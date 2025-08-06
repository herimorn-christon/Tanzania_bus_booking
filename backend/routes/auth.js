const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../config/database');
const { generateJWT, generateRandomString, formatTanzanianPhone } = require('../utils/helpers');
const { userRegistrationValidation, userLoginValidation, handleValidationErrors } = require('../middleware/validation');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Register new user
router.post('/register', userRegistrationValidation, handleValidationErrors, async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { first_name, last_name, email, phone, password, preferred_language = 'en' } = req.body;
    
    // Check if user already exists
    const existingUser = await client.query(
      'SELECT id FROM users WHERE email = $1 OR phone = $2',
      [email, formatTanzanianPhone(phone)]
    );
    
    if (existingUser.rows.length > 0) {
      return res.status(400).json({ 
        message: 'User with this email or phone number already exists' 
      });
    }
    
    // Hash password
    const saltRounds = 12;
    const password_hash = await bcrypt.hash(password, saltRounds);
    
    // Generate verification token
    const verification_token = generateRandomString(32);
    
    // Insert new user
    const result = await client.query(`
      INSERT INTO users (first_name, last_name, email, phone, password_hash, verification_token, preferred_language)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id, first_name, last_name, email, phone, role, is_verified, preferred_language, created_at
    `, [first_name, last_name, email, formatTanzanianPhone(phone), password_hash, verification_token, preferred_language]);
    
    const newUser = result.rows[0];
    
    // Generate JWT token
    const token = generateJWT(newUser.id, newUser.role);
    
    // TODO: Send verification email/SMS
    
    res.status(201).json({
      message: 'User registered successfully',
      user: {
        id: newUser.id,
        first_name: newUser.first_name,
        last_name: newUser.last_name,
        email: newUser.email,
        phone: newUser.phone,
        role: newUser.role,
        is_verified: newUser.is_verified,
        preferred_language: newUser.preferred_language,
        created_at: newUser.created_at
      },
      token
    });
    
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Login user
router.post('/login', userLoginValidation, handleValidationErrors, async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { email, password } = req.body;
    
    // Find user by email
    const result = await client.query(
      'SELECT id, first_name, last_name, email, phone, password_hash, role, is_verified, preferred_language FROM users WHERE email = $1',
      [email]
    );
    
    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    
    const user = result.rows[0];
    
    // Check password
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    
    // Generate JWT token
    const token = generateJWT(user.id, user.role);
    
    // Update last login timestamp
    await client.query(
      'UPDATE users SET updated_at = CURRENT_TIMESTAMP WHERE id = $1',
      [user.id]
    );
    
    res.json({
      message: 'Login successful',
      user: {
        id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        is_verified: user.is_verified,
        preferred_language: user.preferred_language
      },
      token
    });
    
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Get current user profile
router.get('/profile', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  
  try {
    const result = await client.query(
      'SELECT id, first_name, last_name, email, phone, role, is_verified, preferred_language, created_at, updated_at FROM users WHERE id = $1',
      [req.user.id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({
      user: result.rows[0]
    });
    
  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Update user profile
router.put('/profile', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { first_name, last_name, phone, preferred_language } = req.body;
    const updates = [];
    const values = [];
    let valueIndex = 1;
    
    if (first_name) {
      updates.push(`first_name = $${valueIndex++}`);
      values.push(first_name.trim());
    }
    
    if (last_name) {
      updates.push(`last_name = $${valueIndex++}`);
      values.push(last_name.trim());
    }
    
    if (phone) {
      updates.push(`phone = $${valueIndex++}`);
      values.push(formatTanzanianPhone(phone));
    }
    
    if (preferred_language) {
      updates.push(`preferred_language = $${valueIndex++}`);
      values.push(preferred_language);
    }
    
    if (updates.length === 0) {
      return res.status(400).json({ message: 'No valid fields to update' });
    }
    
    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(req.user.id);
    
    const query = `
      UPDATE users 
      SET ${updates.join(', ')}
      WHERE id = $${valueIndex}
      RETURNING id, first_name, last_name, email, phone, role, is_verified, preferred_language, updated_at
    `;
    
    const result = await client.query(query, values);
    
    res.json({
      message: 'Profile updated successfully',
      user: result.rows[0]
    });
    
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Change password
router.put('/change-password', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { current_password, new_password } = req.body;
    
    if (!current_password || !new_password) {
      return res.status(400).json({ message: 'Current password and new password are required' });
    }
    
    // Get current password hash
    const userResult = await client.query(
      'SELECT password_hash FROM users WHERE id = $1',
      [req.user.id]
    );
    
    const user = userResult.rows[0];
    
    // Verify current password
    const isCurrentPasswordValid = await bcrypt.compare(current_password, user.password_hash);
    if (!isCurrentPasswordValid) {
      return res.status(401).json({ message: 'Current password is incorrect' });
    }
    
    // Hash new password
    const saltRounds = 12;
    const new_password_hash = await bcrypt.hash(new_password, saltRounds);
    
    // Update password
    await client.query(
      'UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [new_password_hash, req.user.id]
    );
    
    res.json({ message: 'Password changed successfully' });
    
  } catch (error) {
    console.error('Password change error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Request password reset
router.post('/forgot-password', async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { email } = req.body;
    
    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }
    
    // Check if user exists
    const userResult = await client.query(
      'SELECT id FROM users WHERE email = $1',
      [email]
    );
    
    if (userResult.rows.length === 0) {
      // Don't reveal if email exists
      return res.json({ message: 'If the email exists, a reset link has been sent' });
    }
    
    // Generate reset token
    const reset_token = generateRandomString(32);
    const reset_expires = new Date(Date.now() + 3600000); // 1 hour
    
    // Save reset token
    await client.query(
      'UPDATE users SET reset_token = $1, reset_token_expires = $2 WHERE email = $3',
      [reset_token, reset_expires, email]
    );
    
    // TODO: Send reset email
    
    res.json({ message: 'If the email exists, a reset link has been sent' });
    
  } catch (error) {
    console.error('Password reset request error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Reset password with token
router.post('/reset-password', async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { token, new_password } = req.body;
    
    if (!token || !new_password) {
      return res.status(400).json({ message: 'Token and new password are required' });
    }
    
    // Find user with valid reset token
    const userResult = await client.query(
      'SELECT id FROM users WHERE reset_token = $1 AND reset_token_expires > CURRENT_TIMESTAMP',
      [token]
    );
    
    if (userResult.rows.length === 0) {
      return res.status(400).json({ message: 'Invalid or expired reset token' });
    }
    
    const user = userResult.rows[0];
    
    // Hash new password
    const saltRounds = 12;
    const password_hash = await bcrypt.hash(new_password, saltRounds);
    
    // Update password and clear reset token
    await client.query(
      'UPDATE users SET password_hash = $1, reset_token = NULL, reset_token_expires = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [password_hash, user.id]
    );
    
    res.json({ message: 'Password reset successfully' });
    
  } catch (error) {
    console.error('Password reset error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

module.exports = router;