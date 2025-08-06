const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../config/database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { generateJWT, formatTanzanianPhone } = require('../utils/helpers');

const router = express.Router();

// Get all users (Admin only)
router.get('/', authenticateToken, requireRole('admin'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { role, search, page = 1, limit = 20 } = req.query;
    
    let query = `
      SELECT 
        id, first_name, last_name, email, phone, role, is_verified, 
        preferred_language, created_at, updated_at
      FROM users 
      WHERE 1=1
    `;
    
    const values = [];
    let valueIndex = 1;
    
    if (role) {
      query += ` AND role = $${valueIndex++}`;
      values.push(role);
    }
    
    if (search) {
      query += ` AND (first_name ILIKE $${valueIndex++} OR last_name ILIKE $${valueIndex++} OR email ILIKE $${valueIndex++})`;
      values.push(`%${search}%`, `%${search}%`, `%${search}%`);
      valueIndex += 2;
    }
    
    query += ` ORDER BY created_at DESC`;
    
    // Add pagination
    const offset = (page - 1) * limit;
    query += ` LIMIT $${valueIndex++} OFFSET $${valueIndex++}`;
    values.push(limit, offset);
    
    const result = await client.query(query, values);
    
    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM users WHERE 1=1';
    const countValues = [];
    let countIndex = 1;
    
    if (role) {
      countQuery += ` AND role = $${countIndex++}`;
      countValues.push(role);
    }
    
    if (search) {
      countQuery += ` AND (first_name ILIKE $${countIndex++} OR last_name ILIKE $${countIndex++} OR email ILIKE $${countIndex++})`;
      countValues.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    
    const countResult = await client.query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count);
    
    res.json({
      users: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
    
  } catch (error) {
    console.error('Users fetch error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Get user by ID (Admin only)
router.get('/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { id } = req.params;
    
    const result = await client.query(
      'SELECT id, first_name, last_name, email, phone, role, is_verified, preferred_language, created_at, updated_at FROM users WHERE id = $1',
      [id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({ user: result.rows[0] });
    
  } catch (error) {
    console.error('User fetch error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Create new user (Admin only)
router.post('/', authenticateToken, requireRole('admin'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { first_name, last_name, email, phone, password, role = 'passenger', preferred_language = 'en' } = req.body;
    
    // Validate required fields
    if (!first_name || !last_name || !email || !phone || !password) {
      return res.status(400).json({ message: 'All fields are required' });
    }
    
    // Check if user already exists
    const existingUser = await client.query(
      'SELECT id FROM users WHERE email = $1 OR phone = $2',
      [email, formatTanzanianPhone(phone)]
    );
    
    if (existingUser.rows.length > 0) {
      return res.status(400).json({ message: 'User with this email or phone already exists' });
    }
    
    // Hash password
    const saltRounds = 12;
    const password_hash = await bcrypt.hash(password, saltRounds);
    
    // Insert new user
    const result = await client.query(`
      INSERT INTO users (first_name, last_name, email, phone, password_hash, role, preferred_language, is_verified)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING id, first_name, last_name, email, phone, role, is_verified, preferred_language, created_at
    `, [first_name, last_name, email, formatTanzanianPhone(phone), password_hash, role, preferred_language, true]);
    
    res.status(201).json({
      message: 'User created successfully',
      user: result.rows[0]
    });
    
  } catch (error) {
    console.error('User creation error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Update user (Admin only)
router.put('/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { id } = req.params;
    const { first_name, last_name, phone, role, is_verified, preferred_language } = req.body;
    
    const updates = [];
    const values = [];
    let valueIndex = 1;
    
    if (first_name) {
      updates.push(`first_name = $${valueIndex++}`);
      values.push(first_name);
    }
    
    if (last_name) {
      updates.push(`last_name = $${valueIndex++}`);
      values.push(last_name);
    }
    
    if (phone) {
      updates.push(`phone = $${valueIndex++}`);
      values.push(formatTanzanianPhone(phone));
    }
    
    if (role) {
      updates.push(`role = $${valueIndex++}`);
      values.push(role);
    }
    
    if (typeof is_verified === 'boolean') {
      updates.push(`is_verified = $${valueIndex++}`);
      values.push(is_verified);
    }
    
    if (preferred_language) {
      updates.push(`preferred_language = $${valueIndex++}`);
      values.push(preferred_language);
    }
    
    if (updates.length === 0) {
      return res.status(400).json({ message: 'No valid fields to update' });
    }
    
    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);
    
    const query = `
      UPDATE users 
      SET ${updates.join(', ')}
      WHERE id = $${valueIndex}
      RETURNING id, first_name, last_name, email, phone, role, is_verified, preferred_language, updated_at
    `;
    
    const result = await client.query(query, values);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({
      message: 'User updated successfully',
      user: result.rows[0]
    });
    
  } catch (error) {
    console.error('User update error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Delete user (Admin only)
router.delete('/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { id } = req.params;
    
    // Check if user has active bookings
    const bookingCheck = await client.query(
      'SELECT COUNT(*) as count FROM bookings WHERE user_id = $1 AND booking_status IN ($2, $3)',
      [id, 'confirmed', 'pending']
    );
    
    if (parseInt(bookingCheck.rows[0].count) > 0) {
      return res.status(400).json({ 
        message: 'Cannot delete user with active bookings' 
      });
    }
    
    // Delete user
    const result = await client.query(
      'DELETE FROM users WHERE id = $1 RETURNING id',
      [id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({ message: 'User deleted successfully' });
    
  } catch (error) {
    console.error('User deletion error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Change user password (Admin only)
router.put('/:id/password', authenticateToken, requireRole('admin'), async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { id } = req.params;
    const { new_password } = req.body;
    
    if (!new_password) {
      return res.status(400).json({ message: 'New password is required' });
    }
    
    // Hash new password
    const saltRounds = 12;
    const password_hash = await bcrypt.hash(new_password, saltRounds);
    
    // Update password
    const result = await client.query(
      'UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING id',
      [password_hash, id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({ message: 'Password updated successfully' });
    
  } catch (error) {
    console.error('Password update error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

module.exports = router;