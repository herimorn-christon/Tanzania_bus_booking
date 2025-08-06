const express = require('express');
const pool = require('../config/database');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// Get all schedules (Admin/Agent only)
router.get('/', authenticateToken, requireRole('admin', 'agent'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { route_id, bus_id, status = 'active' } = req.query;
    
    let query = `
      SELECT 
        s.*,
        r.route_name,
        r.origin,
        r.destination,
        b.bus_number,
        b.bus_type
      FROM schedules s
      JOIN routes r ON s.route_id = r.id
      JOIN buses b ON s.bus_id = b.id
      WHERE s.status = $1
    `;
    
    const values = [status];
    let valueIndex = 2;
    
    if (route_id) {
      query += ` AND s.route_id = $${valueIndex++}`;
      values.push(route_id);
    }
    
    if (bus_id) {
      query += ` AND s.bus_id = $${valueIndex++}`;
      values.push(bus_id);
    }
    
    query += ' ORDER BY r.route_name, s.departure_time';
    
    const result = await client.query(query, values);
    
    res.json({
      schedules: result.rows,
      total: result.rows.length
    });
    
  } catch (error) {
    console.error('Schedules fetch error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Create new schedule (Admin only)
router.post('/', authenticateToken, requireRole('admin'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const {
      route_id,
      bus_id,
      departure_time,
      arrival_time,
      days_of_week,
      effective_from,
      effective_until,
      fare_modifier = 1.0
    } = req.body;
    
    // Validate required fields
    if (!route_id || !bus_id || !departure_time || !arrival_time || !days_of_week || !effective_from) {
      return res.status(400).json({ message: 'Missing required fields' });
    }
    
    // Check for schedule conflicts
    const conflictCheck = await client.query(`
      SELECT id FROM schedules 
      WHERE bus_id = $1 
        AND departure_time = $2 
        AND days_of_week && $3 
        AND status = 'active'
        AND (effective_until IS NULL OR effective_until >= $4)
    `, [bus_id, departure_time, days_of_week, effective_from]);
    
    if (conflictCheck.rows.length > 0) {
      return res.status(400).json({ message: 'Schedule conflict detected for this bus' });
    }
    
    const result = await client.query(`
      INSERT INTO schedules (
        route_id, bus_id, departure_time, arrival_time, 
        days_of_week, effective_from, effective_until, fare_modifier
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `, [route_id, bus_id, departure_time, arrival_time, days_of_week, effective_from, effective_until, fare_modifier]);
    
    res.status(201).json({
      message: 'Schedule created successfully',
      schedule: result.rows[0]
    });
    
  } catch (error) {
    console.error('Schedule creation error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Update schedule (Admin only)
router.put('/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { id } = req.params;
    const {
      departure_time,
      arrival_time,
      days_of_week,
      effective_until,
      fare_modifier,
      status
    } = req.body;
    
    const updates = [];
    const values = [];
    let valueIndex = 1;
    
    if (departure_time) {
      updates.push(`departure_time = $${valueIndex++}`);
      values.push(departure_time);
    }
    
    if (arrival_time) {
      updates.push(`arrival_time = $${valueIndex++}`);
      values.push(arrival_time);
    }
    
    if (days_of_week) {
      updates.push(`days_of_week = $${valueIndex++}`);
      values.push(days_of_week);
    }
    
    if (effective_until !== undefined) {
      updates.push(`effective_until = $${valueIndex++}`);
      values.push(effective_until);
    }
    
    if (fare_modifier) {
      updates.push(`fare_modifier = $${valueIndex++}`);
      values.push(fare_modifier);
    }
    
    if (status) {
      updates.push(`status = $${valueIndex++}`);
      values.push(status);
    }
    
    if (updates.length === 0) {
      return res.status(400).json({ message: 'No valid fields to update' });
    }
    
    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);
    
    const query = `
      UPDATE schedules 
      SET ${updates.join(', ')}
      WHERE id = $${valueIndex}
      RETURNING *
    `;
    
    const result = await client.query(query, values);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Schedule not found' });
    }
    
    res.json({
      message: 'Schedule updated successfully',
      schedule: result.rows[0]
    });
    
  } catch (error) {
    console.error('Schedule update error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Delete schedule (Admin only)
router.delete('/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { id } = req.params;
    
    // Check if schedule has future trips
    const tripCheck = await client.query(`
      SELECT COUNT(*) as count 
      FROM trips 
      WHERE schedule_id = $1 AND trip_date >= CURRENT_DATE AND status NOT IN ('cancelled', 'arrived')
    `, [id]);
    
    if (parseInt(tripCheck.rows[0].count) > 0) {
      return res.status(400).json({ 
        message: 'Cannot delete schedule with active or future trips' 
      });
    }
    
    // Soft delete by setting status to inactive
    const result = await client.query(
      'UPDATE schedules SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *',
      ['inactive', id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Schedule not found' });
    }
    
    res.json({ message: 'Schedule deactivated successfully' });
    
  } catch (error) {
    console.error('Schedule deletion error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

module.exports = router;