const express = require('express');
const pool = require('../config/database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { busValidation, handleValidationErrors } = require('../middleware/validation');

const router = express.Router();

// Get all buses (Admin/Agent only)
router.get('/', authenticateToken, requireRole('admin', 'agent'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { status, bus_type, page = 1, limit = 20 } = req.query;
    let query = 'SELECT * FROM buses WHERE 1=1';
    const values = [];
    let valueIndex = 1;
    
    if (status) {
      query += ` AND status = $${valueIndex++}`;
      values.push(status);
    }
    
    if (bus_type) {
      query += ` AND bus_type = $${valueIndex++}`;
      values.push(bus_type);
    }
    
    // Add pagination
    const offset = (page - 1) * limit;
    query += ` ORDER BY bus_number LIMIT $${valueIndex++} OFFSET $${valueIndex++}`;
    values.push(limit, offset);
    
    const result = await client.query(query, values);
    
    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM buses WHERE 1=1';
    const countValues = [];
    let countIndex = 1;
    
    if (status) {
      countQuery += ` AND status = $${countIndex++}`;
      countValues.push(status);
    }
    
    if (bus_type) {
      countQuery += ` AND bus_type = $${countIndex++}`;
      countValues.push(bus_type);
    }
    
    const countResult = await client.query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count);
    
    res.json({
      buses: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
    
  } catch (error) {
    console.error('Buses fetch error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Get bus by ID with seats
router.get('/:id', authenticateToken, requireRole('admin', 'agent'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { id } = req.params;
    
    // Get bus details
    const busResult = await client.query(
      'SELECT * FROM buses WHERE id = $1',
      [id]
    );
    
    if (busResult.rows.length === 0) {
      return res.status(404).json({ message: 'Bus not found' });
    }
    
    // Get seats
    const seatsResult = await client.query(
      'SELECT * FROM seats WHERE bus_id = $1 ORDER BY row_number, column_number',
      [id]
    );
    
    const bus = busResult.rows[0];
    bus.seats = seatsResult.rows;
    
    res.json({ bus });
    
  } catch (error) {
    console.error('Bus fetch error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Create new bus (Admin only)
router.post('/', authenticateToken, requireRole('admin'), busValidation, handleValidationErrors, async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { 
      bus_number, 
      plate_number, 
      bus_type, 
      capacity, 
      amenities = {},
      seats_layout = []
    } = req.body;
    
    // Insert bus
    const busResult = await client.query(`
      INSERT INTO buses (bus_number, plate_number, bus_type, capacity, amenities)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `, [bus_number, plate_number, bus_type, capacity, JSON.stringify(amenities)]);
    
    const newBus = busResult.rows[0];
    
    // Create default seat layout if not provided
    let seatLayout = seats_layout;
    if (seatLayout.length === 0) {
      seatLayout = generateDefaultSeatLayout(capacity);
    }
    
    // Insert seats
    for (const seat of seatLayout) {
      await client.query(`
        INSERT INTO seats (bus_id, seat_number, row_number, column_number, seat_type)
        VALUES ($1, $2, $3, $4, $5)
      `, [
        newBus.id,
        seat.seat_number,
        seat.row_number,
        seat.column_number,
        seat.seat_type || 'standard'
      ]);
    }
    
    await client.query('COMMIT');
    
    res.status(201).json({
      message: 'Bus created successfully',
      bus: newBus
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Bus creation error:', error);
    
    if (error.code === '23505') { // Unique constraint violation
      return res.status(400).json({ message: 'Bus number or plate number already exists' });
    }
    
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Update bus (Admin only)
router.put('/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { id } = req.params;
    const { 
      bus_number, 
      plate_number, 
      bus_type, 
      capacity, 
      amenities,
      status,
      last_service_date,
      next_service_date
    } = req.body;
    
    const updates = [];
    const values = [];
    let valueIndex = 1;
    
    if (bus_number) {
      updates.push(`bus_number = $${valueIndex++}`);
      values.push(bus_number);
    }
    
    if (plate_number) {
      updates.push(`plate_number = $${valueIndex++}`);
      values.push(plate_number);
    }
    
    if (bus_type) {
      updates.push(`bus_type = $${valueIndex++}`);
      values.push(bus_type);
    }
    
    if (capacity) {
      updates.push(`capacity = $${valueIndex++}`);
      values.push(capacity);
    }
    
    if (amenities) {
      updates.push(`amenities = $${valueIndex++}`);
      values.push(JSON.stringify(amenities));
    }
    
    if (status) {
      updates.push(`status = $${valueIndex++}`);
      values.push(status);
    }
    
    if (last_service_date) {
      updates.push(`last_service_date = $${valueIndex++}`);
      values.push(last_service_date);
    }
    
    if (next_service_date) {
      updates.push(`next_service_date = $${valueIndex++}`);
      values.push(next_service_date);
    }
    
    if (updates.length === 0) {
      return res.status(400).json({ message: 'No valid fields to update' });
    }
    
    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);
    
    const query = `
      UPDATE buses 
      SET ${updates.join(', ')}
      WHERE id = $${valueIndex}
      RETURNING *
    `;
    
    const result = await client.query(query, values);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Bus not found' });
    }
    
    res.json({
      message: 'Bus updated successfully',
      bus: result.rows[0]
    });
    
  } catch (error) {
    console.error('Bus update error:', error);
    
    if (error.code === '23505') { // Unique constraint violation
      return res.status(400).json({ message: 'Bus number or plate number already exists' });
    }
    
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Delete bus (Admin only)
router.delete('/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { id } = req.params;
    
    // Check if bus has active trips
    const tripCheck = await client.query(`
      SELECT COUNT(*) as count 
      FROM trips t
      JOIN schedules s ON t.schedule_id = s.id
      WHERE s.bus_id = $1 AND t.trip_date >= CURRENT_DATE AND t.status NOT IN ('cancelled', 'arrived')
    `, [id]);
    
    if (parseInt(tripCheck.rows[0].count) > 0) {
      return res.status(400).json({ 
        message: 'Cannot delete bus with active or future trips' 
      });
    }
    
    // Soft delete by setting status to retired
    const result = await client.query(
      'UPDATE buses SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *',
      ['retired', id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Bus not found' });
    }
    
    res.json({ message: 'Bus retired successfully' });
    
  } catch (error) {
    console.error('Bus deletion error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Helper function to generate default seat layout
function generateDefaultSeatLayout(capacity) {
  const seats = [];
  const seatsPerRow = 4; // 2-2 configuration
  const rows = Math.ceil(capacity / seatsPerRow);
  
  let seatNumber = 1;
  for (let row = 1; row <= rows; row++) {
    for (let col = 1; col <= seatsPerRow && seatNumber <= capacity; col++) {
      seats.push({
        seat_number: seatNumber.toString().padStart(2, '0'),
        row_number: row,
        column_number: col,
        seat_type: 'standard'
      });
      seatNumber++;
    }
  }
  
  return seats;
}

module.exports = router;