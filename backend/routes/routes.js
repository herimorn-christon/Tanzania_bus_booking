const express = require('express');
const pool = require('../config/database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { routeValidation, handleValidationErrors } = require('../middleware/validation');

const router = express.Router();

// Get all routes (public)
router.get('/', async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { origin, destination, status = 'active' } = req.query;
    let query = 'SELECT * FROM routes WHERE status = $1';
    const values = [status];
    let valueIndex = 2;
    
    if (origin) {
      query += ` AND LOWER(origin) LIKE LOWER($${valueIndex})`;
      values.push(`%${origin}%`);
      valueIndex++;
    }
    
    if (destination) {
      query += ` AND LOWER(destination) LIKE LOWER($${valueIndex})`;
      values.push(`%${destination}%`);
      valueIndex++;
    }
    
    query += ' ORDER BY route_name';
    
    const result = await client.query(query, values);
    
    res.json({
      routes: result.rows,
      total: result.rows.length
    });
    
  } catch (error) {
    console.error('Routes fetch error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Get popular routes
router.get('/popular', async (req, res) => {
  const client = await pool.connect();
  
  try {
    const query = `
      SELECT 
        r.*,
        COUNT(b.id) as booking_count,
        AVG(b.total_amount) as avg_fare
      FROM routes r
      LEFT JOIN trips t ON r.id = t.schedule_id
      LEFT JOIN bookings b ON t.id = b.trip_id 
      WHERE r.status = 'active' 
        AND b.created_at >= CURRENT_DATE - INTERVAL '30 days'
      GROUP BY r.id
      ORDER BY booking_count DESC, r.route_name
      LIMIT 8
    `;
    
    const result = await client.query(query);
    
    res.json({
      routes: result.rows
    });
    
  } catch (error) {
    console.error('Popular routes fetch error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Get route by ID with stages
router.get('/:id', async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { id } = req.params;
    
    // Get route
    const routeResult = await client.query(
      'SELECT * FROM routes WHERE id = $1',
      [id]
    );
    
    if (routeResult.rows.length === 0) {
      return res.status(404).json({ message: 'Route not found' });
    }
    
    // Get route stages
    const stagesResult = await client.query(
      'SELECT * FROM route_stages WHERE route_id = $1 ORDER BY stage_order',
      [id]
    );
    
    const route = routeResult.rows[0];
    route.stages = stagesResult.rows;
    
    res.json({ route });
    
  } catch (error) {
    console.error('Route fetch error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Create new route (Admin only)
router.post('/', authenticateToken, requireRole('admin'), routeValidation, handleValidationErrors, async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { 
      route_name, 
      origin, 
      destination, 
      distance_km, 
      estimated_duration_hours, 
      base_fare,
      stages = []
    } = req.body;
    
    // Insert route
    const routeResult = await client.query(`
      INSERT INTO routes (route_name, origin, destination, distance_km, estimated_duration_hours, base_fare)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `, [route_name, origin, destination, distance_km, estimated_duration_hours, base_fare]);
    
    const newRoute = routeResult.rows[0];
    
    // Insert stages if provided
    if (stages.length > 0) {
      for (let i = 0; i < stages.length; i++) {
        const stage = stages[i];
        await client.query(`
          INSERT INTO route_stages (route_id, stage_name, stage_order, distance_from_origin, duration_from_origin_hours, fare_from_origin)
          VALUES ($1, $2, $3, $4, $5, $6)
        `, [
          newRoute.id,
          stage.stage_name,
          i + 1,
          stage.distance_from_origin,
          stage.duration_from_origin_hours,
          stage.fare_from_origin
        ]);
      }
    }
    
    await client.query('COMMIT');
    
    res.status(201).json({
      message: 'Route created successfully',
      route: newRoute
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Route creation error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Update route (Admin only)
router.put('/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { id } = req.params;
    const { 
      route_name, 
      origin, 
      destination, 
      distance_km, 
      estimated_duration_hours, 
      base_fare,
      status
    } = req.body;
    
    const updates = [];
    const values = [];
    let valueIndex = 1;
    
    if (route_name) {
      updates.push(`route_name = $${valueIndex++}`);
      values.push(route_name);
    }
    
    if (origin) {
      updates.push(`origin = $${valueIndex++}`);
      values.push(origin);
    }
    
    if (destination) {
      updates.push(`destination = $${valueIndex++}`);
      values.push(destination);
    }
    
    if (distance_km) {
      updates.push(`distance_km = $${valueIndex++}`);
      values.push(distance_km);
    }
    
    if (estimated_duration_hours) {
      updates.push(`estimated_duration_hours = $${valueIndex++}`);
      values.push(estimated_duration_hours);
    }
    
    if (base_fare) {
      updates.push(`base_fare = $${valueIndex++}`);
      values.push(base_fare);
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
      UPDATE routes 
      SET ${updates.join(', ')}
      WHERE id = $${valueIndex}
      RETURNING *
    `;
    
    const result = await client.query(query, values);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Route not found' });
    }
    
    res.json({
      message: 'Route updated successfully',
      route: result.rows[0]
    });
    
  } catch (error) {
    console.error('Route update error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Delete route (Admin only)
router.delete('/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { id } = req.params;
    
    // Check if route has active bookings
    const bookingCheck = await client.query(`
      SELECT COUNT(*) as count 
      FROM bookings b
      JOIN trips t ON b.trip_id = t.id
      JOIN schedules s ON t.schedule_id = s.id
      WHERE s.route_id = $1 AND b.booking_status NOT IN ('cancelled', 'completed')
    `, [id]);
    
    if (parseInt(bookingCheck.rows[0].count) > 0) {
      return res.status(400).json({ 
        message: 'Cannot delete route with active bookings. Cancel or complete all bookings first.' 
      });
    }
    
    // Soft delete by setting status to inactive
    const result = await client.query(
      'UPDATE routes SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *',
      ['inactive', id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Route not found' });
    }
    
    res.json({ message: 'Route deactivated successfully' });
    
  } catch (error) {
    console.error('Route deletion error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

module.exports = router;