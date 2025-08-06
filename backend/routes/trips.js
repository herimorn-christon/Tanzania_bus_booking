const express = require('express');
const pool = require('../config/database');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// Generate trips for schedules (Admin only)
router.post('/generate', authenticateToken, requireRole('admin'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { schedule_id, start_date, end_date } = req.body;
    
    if (!schedule_id || !start_date || !end_date) {
      return res.status(400).json({ message: 'Schedule ID, start date, and end date are required' });
    }
    
    await client.query('BEGIN');
    
    // Get schedule details
    const scheduleResult = await client.query(`
      SELECT 
        s.*,
        r.base_fare,
        b.capacity
      FROM schedules s
      JOIN routes r ON s.route_id = r.id
      JOIN buses b ON s.bus_id = b.id
      WHERE s.id = $1 AND s.status = 'active'
    `, [schedule_id]);
    
    if (scheduleResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Schedule not found or inactive' });
    }
    
    const schedule = scheduleResult.rows[0];
    const startDate = new Date(start_date);
    const endDate = new Date(end_date);
    let generatedTrips = 0;
    
    // Generate trips for each day in the range
    for (let date = new Date(startDate); date <= endDate; date.setDate(date.getDate() + 1)) {
      const dayOfWeek = date.getDay() || 7; // Sunday = 7, Monday = 1, etc.
      
      if (schedule.days_of_week.includes(dayOfWeek)) {
        // Check if trip already exists
        const existingTrip = await client.query(
          'SELECT id FROM trips WHERE schedule_id = $1 AND trip_date = $2',
          [schedule_id, date.toISOString().split('T')[0]]
        );
        
        if (existingTrip.rows.length === 0) {
          const departureDatetime = new Date(date);
          const [depHour, depMin] = schedule.departure_time.split(':');
          departureDatetime.setHours(parseInt(depHour), parseInt(depMin), 0, 0);
          
          const arrivalDatetime = new Date(date);
          const [arrHour, arrMin] = schedule.arrival_time.split(':');
          arrivalDatetime.setHours(parseInt(arrHour), parseInt(arrMin), 0, 0);
          
          // If arrival is next day
          if (arrivalDatetime < departureDatetime) {
            arrivalDatetime.setDate(arrivalDatetime.getDate() + 1);
          }
          
          const totalFare = schedule.base_fare * schedule.fare_modifier;
          
          await client.query(`
            INSERT INTO trips (
              schedule_id, trip_date, departure_datetime, arrival_datetime, 
              available_seats, total_fare
            )
            VALUES ($1, $2, $3, $4, $5, $6)
          `, [
            schedule_id,
            date.toISOString().split('T')[0],
            departureDatetime,
            arrivalDatetime,
            schedule.capacity,
            totalFare
          ]);
          
          generatedTrips++;
        }
      }
    }
    
    await client.query('COMMIT');
    
    res.json({
      message: `Generated ${generatedTrips} trips successfully`,
      generated_trips: generatedTrips
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Trip generation error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Get all trips (Admin/Agent only)
router.get('/', authenticateToken, requireRole('admin', 'agent'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { 
      route_id, 
      bus_id, 
      date_from, 
      date_to, 
      status, 
      page = 1, 
      limit = 20 
    } = req.query;
    
    let query = `
      SELECT 
        t.*,
        s.departure_time,
        s.arrival_time,
        r.route_name,
        r.origin,
        r.destination,
        b.bus_number,
        b.bus_type,
        COUNT(bk.id) as total_bookings
      FROM trips t
      JOIN schedules s ON t.schedule_id = s.id
      JOIN routes r ON s.route_id = r.id
      JOIN buses b ON s.bus_id = b.id
      LEFT JOIN bookings bk ON t.id = bk.trip_id AND bk.booking_status IN ('confirmed', 'pending')
      WHERE 1=1
    `;
    
    const values = [];
    let valueIndex = 1;
    
    if (route_id) {
      query += ` AND s.route_id = $${valueIndex++}`;
      values.push(route_id);
    }
    
    if (bus_id) {
      query += ` AND s.bus_id = $${valueIndex++}`;
      values.push(bus_id);
    }
    
    if (date_from) {
      query += ` AND t.trip_date >= $${valueIndex++}`;
      values.push(date_from);
    }
    
    if (date_to) {
      query += ` AND t.trip_date <= $${valueIndex++}`;
      values.push(date_to);
    }
    
    if (status) {
      query += ` AND t.status = $${valueIndex++}`;
      values.push(status);
    }
    
    query += ` GROUP BY t.id, s.departure_time, s.arrival_time, r.route_name, r.origin, r.destination, b.bus_number, b.bus_type`;
    query += ` ORDER BY t.trip_date DESC, s.departure_time`;
    
    // Add pagination
    const offset = (page - 1) * limit;
    query += ` LIMIT $${valueIndex++} OFFSET $${valueIndex++}`;
    values.push(limit, offset);
    
    const result = await client.query(query, values);
    
    // Get total count
    let countQuery = `
      SELECT COUNT(DISTINCT t.id) 
      FROM trips t
      JOIN schedules s ON t.schedule_id = s.id
      WHERE 1=1
    `;
    
    const countValues = [];
    let countIndex = 1;
    
    if (route_id) {
      countQuery += ` AND s.route_id = $${countIndex++}`;
      countValues.push(route_id);
    }
    
    if (bus_id) {
      countQuery += ` AND s.bus_id = $${countIndex++}`;
      countValues.push(bus_id);
    }
    
    if (date_from) {
      countQuery += ` AND t.trip_date >= $${countIndex++}`;
      countValues.push(date_from);
    }
    
    if (date_to) {
      countQuery += ` AND t.trip_date <= $${countIndex++}`;
      countValues.push(date_to);
    }
    
    if (status) {
      countQuery += ` AND t.status = $${countIndex++}`;
      countValues.push(status);
    }
    
    const countResult = await client.query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count);
    
    res.json({
      trips: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
    
  } catch (error) {
    console.error('Trips fetch error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

module.exports = router;