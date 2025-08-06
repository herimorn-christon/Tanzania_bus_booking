const express = require('express');
const pool = require('../config/database');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// Get today's trip manifest for driver
router.get('/manifest/today', authenticateToken, requireRole('driver', 'conductor', 'admin'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const today = new Date().toISOString().split('T')[0];
    
    let query = `
      SELECT 
        t.*,
        s.departure_time,
        s.arrival_time,
        r.route_name,
        r.origin,
        r.destination,
        b.bus_number,
        b.plate_number,
        COUNT(bk.id) as total_bookings,
        COUNT(CASE WHEN bk.checked_in = true THEN 1 END) as checked_in_count
      FROM trips t
      JOIN schedules s ON t.schedule_id = s.id
      JOIN routes r ON s.route_id = r.id
      JOIN buses b ON s.bus_id = b.id
      LEFT JOIN bookings bk ON t.id = bk.trip_id AND bk.booking_status = 'confirmed'
      WHERE t.trip_date = $1
    `;
    
    const values = [today];
    
    if (req.user.role === 'driver') {
      query += ` AND t.driver_id = $2`;
      values.push(req.user.id);
    } else if (req.user.role === 'conductor') {
      query += ` AND t.conductor_id = $2`;
      values.push(req.user.id);
    }
    
    query += ` GROUP BY t.id, s.departure_time, s.arrival_time, r.route_name, r.origin, r.destination, b.bus_number, b.plate_number ORDER BY s.departure_time`;
    
    const result = await client.query(query, values);
    
    res.json({
      trips: result.rows,
      date: today
    });
    
  } catch (error) {
    console.error('Manifest fetch error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Get passenger list for a specific trip
router.get('/trip/:tripId/passengers', authenticateToken, requireRole('driver', 'conductor', 'admin'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { tripId } = req.params;
    
    const result = await client.query(`
      SELECT 
        b.id,
        b.booking_reference,
        b.passenger_name,
        b.passenger_phone,
        b.seat_numbers,
        b.checked_in,
        b.check_in_time,
        b.special_requests,
        b.total_amount,
        u.first_name,
        u.last_name,
        u.email
      FROM bookings b
      LEFT JOIN users u ON b.user_id = u.id
      WHERE b.trip_id = $1 AND b.booking_status = 'confirmed'
      ORDER BY b.seat_numbers
    `, [tripId]);
    
    res.json({
      passengers: result.rows,
      total_passengers: result.rows.length,
      checked_in_count: result.rows.filter(p => p.checked_in).length
    });
    
  } catch (error) {
    console.error('Passenger list fetch error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Check in passenger
router.put('/passenger/:bookingId/checkin', authenticateToken, requireRole('driver', 'conductor', 'admin'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { bookingId } = req.params;
    const { checked_in = true } = req.body;
    
    const result = await client.query(`
      UPDATE bookings 
      SET checked_in = $1, check_in_time = $2, updated_at = CURRENT_TIMESTAMP
      WHERE id = $3 AND booking_status = 'confirmed'
      RETURNING *
    `, [checked_in, checked_in ? new Date() : null, bookingId]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Booking not found or not confirmed' });
    }
    
    res.json({
      message: checked_in ? 'Passenger checked in successfully' : 'Passenger check-in cancelled',
      booking: result.rows[0]
    });
    
  } catch (error) {
    console.error('Passenger check-in error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Update trip status
router.put('/trip/:tripId/status', authenticateToken, requireRole('driver', 'conductor', 'admin'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { tripId } = req.params;
    const { status, notes } = req.body;
    
    if (!['scheduled', 'boarding', 'departed', 'arrived', 'cancelled'].includes(status)) {
      return res.status(400).json({ message: 'Invalid trip status' });
    }
    
    const updates = ['status = $1', 'updated_at = CURRENT_TIMESTAMP'];
    const values = [status];
    let valueIndex = 2;
    
    if (status === 'departed') {
      updates.push(`actual_departure = $${valueIndex++}`);
      values.push(new Date());
    } else if (status === 'arrived') {
      updates.push(`actual_arrival = $${valueIndex++}`);
      values.push(new Date());
    }
    
    if (notes) {
      updates.push(`notes = $${valueIndex++}`);
      values.push(notes);
    }
    
    values.push(tripId);
    
    const result = await client.query(`
      UPDATE trips 
      SET ${updates.join(', ')}
      WHERE id = $${valueIndex}
      RETURNING *
    `, values);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Trip not found' });
    }
    
    res.json({
      message: 'Trip status updated successfully',
      trip: result.rows[0]
    });
    
  } catch (error) {
    console.error('Trip status update error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

module.exports = router;