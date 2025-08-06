const express = require('express');
const pool = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get user notifications
router.get('/', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { page = 1, limit = 20, unread_only = false } = req.query;
    
    let query = 'SELECT * FROM notifications WHERE user_id = $1';
    const values = [req.user.id];
    let valueIndex = 2;
    
    if (unread_only === 'true') {
      query += ` AND is_read = false`;
    }
    
    query += ` ORDER BY created_at DESC`;
    
    // Add pagination
    const offset = (page - 1) * limit;
    query += ` LIMIT $${valueIndex++} OFFSET $${valueIndex++}`;
    values.push(limit, offset);
    
    const result = await client.query(query, values);
    
    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM notifications WHERE user_id = $1';
    const countValues = [req.user.id];
    
    if (unread_only === 'true') {
      countQuery += ` AND is_read = false`;
    }
    
    const countResult = await client.query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count);
    
    res.json({
      notifications: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
    
  } catch (error) {
    console.error('Notifications fetch error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Mark notification as read
router.put('/:id/read', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { id } = req.params;
    
    const result = await client.query(
      'UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2 RETURNING *',
      [id, req.user.id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Notification not found' });
    }
    
    res.json({
      message: 'Notification marked as read',
      notification: result.rows[0]
    });
    
  } catch (error) {
    console.error('Notification update error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Mark all notifications as read
router.put('/mark-all-read', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query(
      'UPDATE notifications SET is_read = true WHERE user_id = $1 AND is_read = false',
      [req.user.id]
    );
    
    res.json({ message: 'All notifications marked as read' });
    
  } catch (error) {
    console.error('Mark all read error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Create notification (internal use)
const createNotification = async (userId, title, message, type = 'info', actionUrl = null) => {
  const client = await pool.connect();
  
  try {
    await client.query(`
      INSERT INTO notifications (user_id, title, message, type, action_url)
      VALUES ($1, $2, $3, $4, $5)
    `, [userId, title, message, type, actionUrl]);
  } catch (error) {
    console.error('Create notification error:', error);
  } finally {
    client.release();
  }
};

module.exports = { router, createNotification };