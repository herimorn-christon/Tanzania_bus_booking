const express = require('express');
const pool = require('../config/database');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// Dashboard statistics
router.get('/dashboard/stats', authenticateToken, requireRole('admin', 'agent'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const today = new Date().toISOString().split('T')[0];
    
    const todayBookingsResult = await client.query(
      'SELECT COUNT(*) as count, COALESCE(SUM(total_amount), 0) as revenue FROM bookings WHERE created_at::date = $1',
      [today]
    );
    
    const thisMonth = new Date().toISOString().slice(0, 7);
    const monthBookingsResult = await client.query(
      'SELECT COUNT(*) as count, COALESCE(SUM(total_amount), 0) as revenue FROM bookings WHERE DATE(created_at) >= $1 AND DATE(created_at) <= $2',
      [`${thisMonth}-01`, `${thisMonth}-31`]
    );
    
    const activeBusesResult = await client.query(
      'SELECT COUNT(*) as count FROM buses WHERE status = $1',
      ['active']
    );
    
    const pendingPaymentsResult = await client.query(
      'SELECT COUNT(*) as count FROM bookings WHERE payment_status = $1',
      ['pending']
    );
    
    const recentBookingsResult = await client.query(`
      SELECT 
        b.booking_reference,
        b.passenger_name,
        b.total_amount,
        b.booking_status,
        b.created_at,
        r.origin,
        r.destination,
        t.trip_date
      FROM bookings b
      JOIN trips t ON b.trip_id = t.id
      JOIN schedules s ON t.schedule_id = s.id
      JOIN routes r ON s.route_id = r.id
      ORDER BY b.created_at DESC
      LIMIT 10
    `);
    
    res.json({
      today: {
        bookings: parseInt(todayBookingsResult.rows[0].count || 0),
        revenue: parseFloat(todayBookingsResult.rows[0].revenue || 0)
      },
      month: {
        bookings: parseInt(monthBookingsResult.rows[0].count || 0),
        revenue: parseFloat(monthBookingsResult.rows[0].revenue || 0)
      },
      active_buses: parseInt(activeBusesResult.rows[0].count || 0),
      pending_payments: parseInt(pendingPaymentsResult.rows[0].count || 0),
      recent_bookings: recentBookingsResult.rows
    });
    
  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Get all bookings with filters (Admin/Agent)
router.get('/bookings', authenticateToken, requireRole('admin', 'agent'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { 
      status, 
      route_id, 
      date_from, 
      date_to, 
      search, 
      page = 1, 
      limit = 20 
    } = req.query;
    
    let query = `
      SELECT 
        b.*,
        t.trip_date,
        t.departure_datetime,
        r.route_name,
        r.origin,
        r.destination,
        bus.bus_number,
        u.first_name,
        u.last_name,
        u.email as user_email
      FROM bookings b
      JOIN trips t ON b.trip_id = t.id
      JOIN schedules s ON t.schedule_id = s.id
      JOIN routes r ON s.route_id = r.id
      JOIN buses bus ON s.bus_id = bus.id
      LEFT JOIN users u ON b.user_id = u.id
      WHERE 1=1
    `;
    
    const values = [];
    let valueIndex = 1;
    
    if (status) {
      query += ` AND b.booking_status = $${valueIndex++}`;
      values.push(status);
    }
    
    if (search) {
      query += ` AND (b.booking_reference ILIKE $${valueIndex++} OR b.passenger_name ILIKE $${valueIndex++})`;
      values.push(`%${search}%`, `%${search}%`);
      valueIndex++;
    }
    
    const offset = (page - 1) * limit;
    query += ` ORDER BY b.created_at DESC LIMIT $${valueIndex++} OFFSET $${valueIndex++}`;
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
    console.error('Admin bookings fetch error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Update booking status (Admin/Agent)
router.put('/bookings/:id/status', authenticateToken, requireRole('admin', 'agent'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { id } = req.params;
    const { status, notes } = req.body;
    
    if (!['pending', 'confirmed', 'cancelled', 'completed'].includes(status)) {
      return res.status(400).json({ message: 'Invalid booking status' });
    }
    
    const result = await client.query(
      'UPDATE bookings SET booking_status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *',
      [status, id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Booking not found' });
    }
    
    res.json({
      message: 'Booking status updated successfully',
      booking: result.rows[0]
    });
    
  } catch (error) {
    console.error('Booking status update error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

module.exports = router;