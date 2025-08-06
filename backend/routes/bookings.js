const express = require('express');
const pool = require('../config/database');
const { authenticateToken, requireRole, optionalAuth } = require('../middleware/auth');
const { bookingValidation, handleValidationErrors } = require('../middleware/validation');
const { generateBookingReference, formatCurrency } = require('../utils/helpers');

const router = express.Router();

// Search trips
router.get('/search', optionalAuth, async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { origin, destination, date, passengers = 1 } = req.query;
    
    if (!origin || !destination || !date) {
      return res.status(400).json({ 
        message: 'Origin, destination, and date are required' 
      });
    }
    
    const query = `
      SELECT 
        t.*,
        s.departure_time,
        s.arrival_time,
        s.fare_modifier,
        r.route_name,
        r.origin,
        r.destination,
        r.base_fare,
        r.estimated_duration_hours,
        b.bus_number,
        b.bus_type,
        b.amenities,
        (t.total_fare * s.fare_modifier) as final_fare
      FROM trips t
      JOIN schedules s ON t.schedule_id = s.id
      JOIN routes r ON s.route_id = r.id
      JOIN buses b ON s.bus_id = b.id
      WHERE LOWER(r.origin) LIKE LOWER($1)
        AND LOWER(r.destination) LIKE LOWER($2)
        AND t.trip_date = $3
        AND t.status = 'scheduled'
        AND t.available_seats >= $4
        AND r.status = 'active'
        AND b.status = 'active'
      ORDER BY s.departure_time
    `;
    
    const result = await client.query(query, [
      `%${origin}%`,
      `%${destination}%`,
      date,
      passengers
    ]);
    
    res.json({
      trips: result.rows,
      total: result.rows.length
    });
    
  } catch (error) {
    console.error('Trip search error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Get trip details with seat layout
router.get('/trips/:tripId', optionalAuth, async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { tripId } = req.params;
    
    const tripQuery = `
      SELECT 
        t.*,
        s.departure_time,
        s.arrival_time,
        s.fare_modifier,
        r.route_name,
        r.origin,
        r.destination,
        r.base_fare,
        r.estimated_duration_hours,
        b.bus_number,
        b.bus_type,
        b.capacity,
        b.amenities,
        (t.total_fare * s.fare_modifier) as final_fare
      FROM trips t
      JOIN schedules s ON t.schedule_id = s.id
      JOIN routes r ON s.route_id = r.id
      JOIN buses b ON s.bus_id = b.id
      WHERE t.id = $1
    `;
    
    const tripResult = await client.query(tripQuery, [tripId]);
    
    if (tripResult.rows.length === 0) {
      return res.status(404).json({ message: 'Trip not found' });
    }
    
    const trip = tripResult.rows[0];
    
    const seatsQuery = `
      SELECT 
        s.*,
        CASE WHEN EXISTS (
          SELECT 1 FROM bookings b2 
          WHERE b2.trip_id = $1 
            AND b2.booking_status IN ('confirmed', 'pending')
            AND s.seat_number = ANY(b2.seat_numbers)
        ) THEN true ELSE false END as is_booked
      FROM seats s
      WHERE s.bus_id = (
        SELECT bus_id FROM schedules WHERE id = $2
      )
      ORDER BY s.row_number, s.column_number
    `;
    
    const seatsResult = await client.query(seatsQuery, [tripId, trip.schedule_id]);
    trip.seats = seatsResult.rows;
    
    res.json({ trip });
    
  } catch (error) {
    console.error('Trip details error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Create booking
router.post('/', optionalAuth, bookingValidation, handleValidationErrors, async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const {
      trip_id,
      passenger_name,
      passenger_phone,
      passenger_email,
      seat_numbers,
      promo_code,
      special_requests
    } = req.body;
    
    const tripResult = await client.query(`
      SELECT 
        t.*,
        s.fare_modifier,
        r.base_fare,
        (t.total_fare * s.fare_modifier) as final_fare
      FROM trips t
      JOIN schedules s ON t.schedule_id = s.id
      JOIN routes r ON s.route_id = r.id
      WHERE t.id = $1 AND t.status = 'scheduled'
    `, [trip_id]);
    
    if (tripResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Trip not found or not available for booking' });
    }
    
    const trip = tripResult.rows[0];
    
    const bookedSeatsResult = await client.query(`
      SELECT UNNEST(seat_numbers) as seat_number
      FROM bookings 
      WHERE trip_id = $1 AND booking_status IN ('confirmed', 'pending')
    `, [trip_id]);
    
    const bookedSeats = bookedSeatsResult.rows.map(row => row.seat_number);
    const conflictingSeats = seat_numbers.filter(seat => bookedSeats.includes(seat));
    
    if (conflictingSeats.length > 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ 
        message: 'Some seats are already booked',
        conflicting_seats: conflictingSeats
      });
    }
    
    if (trip.available_seats < seat_numbers.length) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Not enough seats available' });
    }
    
    let total_amount = trip.final_fare * seat_numbers.length;
    let discount_amount = 0;
    
    const booking_reference = generateBookingReference();
    
    const bookingResult = await client.query(`
      INSERT INTO bookings (
        booking_reference, user_id, trip_id, passenger_name, passenger_phone, 
        passenger_email, seat_numbers, total_amount, promo_code, discount_amount,
        booking_source, special_requests
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *
    `, [
      booking_reference,
      req.user ? req.user.id : null,
      trip_id,
      passenger_name,
      passenger_phone,
      passenger_email,
      seat_numbers,
      total_amount,
      promo_code,
      discount_amount,
      req.user ? 'online' : 'guest',
      special_requests
    ]);
    
    const booking = bookingResult.rows[0];
    
    await client.query(
      'UPDATE trips SET available_seats = available_seats - $1 WHERE id = $2',
      [seat_numbers.length, trip_id]
    );
    
    await client.query('COMMIT');
    
    res.status(201).json({
      message: 'Booking created successfully',
      booking
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Booking creation error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Get booking by reference
router.get('/:reference', optionalAuth, async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { reference } = req.params;
    
    const query = `
      SELECT 
        b.*,
        t.trip_date,
        t.departure_datetime,
        t.arrival_datetime,
        r.route_name,
        r.origin,
        r.destination,
        bus.bus_number,
        bus.bus_type,
        s.departure_time,
        s.arrival_time
      FROM bookings b
      JOIN trips t ON b.trip_id = t.id
      JOIN schedules s ON t.schedule_id = s.id
      JOIN routes r ON s.route_id = r.id
      JOIN buses bus ON s.bus_id = bus.id
      WHERE b.booking_reference = $1
    `;
    
    const result = await client.query(query, [reference]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Booking not found' });
    }
    
    const booking = result.rows[0];
    
    if (req.user && booking.user_id !== req.user.id && !['admin', 'agent'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    res.json({ booking });
    
  } catch (error) {
    console.error('Booking fetch error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Get user bookings
router.get('/user/history', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { status, page = 1, limit = 10 } = req.query;
    
    let query = `
      SELECT 
        b.*,
        t.trip_date,
        t.departure_datetime,
        r.route_name,
        r.origin,
        r.destination,
        bus.bus_number,
        bus.bus_type
      FROM bookings b
      JOIN trips t ON b.trip_id = t.id
      JOIN schedules s ON t.schedule_id = s.id
      JOIN routes r ON s.route_id = r.id
      JOIN buses bus ON s.bus_id = bus.id
      WHERE b.user_id = $1
    `;
    
    const values = [req.user.id];
    let valueIndex = 2;
    
    if (status) {
      query += ` AND b.booking_status = $${valueIndex++}`;
      values.push(status);
    }
    
    query += ` ORDER BY b.created_at DESC`;
    
    const offset = (page - 1) * limit;
    query += ` LIMIT $${valueIndex++} OFFSET $${valueIndex++}`;
    values.push(limit, offset);
    
    const result = await client.query(query, values);
    
    res.json({
      bookings: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: result.rows.length
      }
    });
    
  } catch (error) {
    console.error('User bookings fetch error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Cancel booking
router.put('/:reference/cancel', optionalAuth, async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { reference } = req.params;
    const { reason } = req.body;
    
    const bookingResult = await client.query(`
      SELECT b.*, t.trip_date, t.departure_datetime
      FROM bookings b
      JOIN trips t ON b.trip_id = t.id
      WHERE b.booking_reference = $1
    `, [reference]);
    
    if (bookingResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Booking not found' });
    }
    
    const booking = bookingResult.rows[0];
    
    if (req.user && booking.user_id !== req.user.id && !['admin', 'agent'].includes(req.user.role)) {
      await client.query('ROLLBACK');
      return res.status(403).json({ message: 'Access denied' });
    }
    
    if (booking.booking_status === 'cancelled') {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Booking is already cancelled' });
    }
    
    const hoursUntilDeparture = (new Date(booking.departure_datetime) - new Date()) / (1000 * 60 * 60);
    if (hoursUntilDeparture < 2) {
      await client.query('ROLLBACK');
      return res.status(400).json({ 
        message: 'Cannot cancel booking less than 2 hours before departure' 
      });
    }
    
    await client.query(
      'UPDATE bookings SET booking_status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      ['cancelled', booking.id]
    );
    
    await client.query(
      'UPDATE trips SET available_seats = available_seats + $1 WHERE id = $2',
      [booking.seat_numbers.length, booking.trip_id]
    );
    
    if (booking.payment_status === 'paid') {
      await client.query(
        'UPDATE bookings SET payment_status = $1 WHERE id = $2',
        ['refunded', booking.id]
      );
    }
    
    await client.query('COMMIT');
    
    res.json({ 
      message: 'Booking cancelled successfully',
      refund_info: booking.payment_status === 'paid' ? 'Refund will be processed within 3-5 business days' : null
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Booking cancellation error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

module.exports = router;