const express = require('express');
const pool = require('../config/database');
const { authenticateToken, optionalAuth } = require('../middleware/auth');
const { generateRandomString } = require('../utils/helpers');

const router = express.Router();

// Initiate M-Pesa payment
router.post('/mpesa/initiate', optionalAuth, async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { booking_id, phone_number, amount } = req.body;
    
    if (!booking_id || !phone_number || !amount) {
      return res.status(400).json({ message: 'Booking ID, phone number, and amount are required' });
    }
    
    const bookingResult = await client.query(
      'SELECT * FROM bookings WHERE id = $1 AND payment_status = $2',
      [booking_id, 'pending']
    );
    
    if (bookingResult.rows.length === 0) {
      return res.status(404).json({ message: 'Booking not found or already paid' });
    }
    
    const transaction_id = `MPESA_${Date.now()}_${generateRandomString(6)}`;
    const checkout_request_id = generateRandomString(20);
    
    const paymentResult = await client.query(`
      INSERT INTO payments (booking_id, transaction_id, payment_method, amount, external_reference)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `, [booking_id, transaction_id, 'mpesa', amount, checkout_request_id]);
    
    const payment = paymentResult.rows[0];
    
    await client.query(`
      INSERT INTO mobile_money_transactions (payment_id, phone_number, provider, checkout_request_id)
      VALUES ($1, $2, $3, $4)
    `, [payment.id, phone_number, 'mpesa', checkout_request_id]);
    
    const mpesaResponse = {
      MerchantRequestID: generateRandomString(15),
      CheckoutRequestID: checkout_request_id,
      ResponseCode: "0",
      ResponseDescription: "Success. Request accepted for processing",
      CustomerMessage: "Success. Request accepted for processing"
    };
    
    res.json({
      message: 'Payment initiated successfully',
      transaction_id,
      checkout_request_id,
      mpesa_response: mpesaResponse
    });
    
  } catch (error) {
    console.error('M-Pesa initiation error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// M-Pesa callback endpoint
router.post('/mpesa/callback', async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { Body } = req.body;
    const { stkCallback } = Body;
    
    const checkout_request_id = stkCallback.CheckoutRequestID;
    const result_code = stkCallback.ResultCode;
    const result_description = stkCallback.ResultDesc;
    
    const transactionResult = await client.query(
      'SELECT * FROM mobile_money_transactions WHERE checkout_request_id = $1',
      [checkout_request_id]
    );
    
    if (transactionResult.rows.length === 0) {
      return res.status(404).json({ message: 'Transaction not found' });
    }
    
    const transaction = transactionResult.rows[0];
    
    await client.query(`
      UPDATE mobile_money_transactions 
      SET result_code = $1, result_description = $2, callback_data = $3, transaction_date = CURRENT_TIMESTAMP
      WHERE id = $4
    `, [result_code, result_description, JSON.stringify(stkCallback), transaction.id]);
    
    const payment_status = result_code === 0 ? 'completed' : 'failed';
    const paid_at = result_code === 0 ? new Date() : null;
    
    await client.query(`
      UPDATE payments 
      SET status = $1, paid_at = $2, payment_gateway_response = $3
      WHERE id = $4
    `, [payment_status, paid_at, JSON.stringify(stkCallback), transaction.payment_id]);
    
    if (result_code === 0) {
      await client.query(
        'UPDATE bookings SET payment_status = $1, booking_status = $2 WHERE id = (SELECT booking_id FROM payments WHERE id = $3)',
        ['paid', 'confirmed', transaction.payment_id]
      );
    }
    
    res.json({ message: 'Callback processed successfully' });
    
  } catch (error) {
    console.error('M-Pesa callback error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Check payment status
router.get('/status/:transaction_id', optionalAuth, async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { transaction_id } = req.params;
    
    const result = await client.query(`
      SELECT 
        p.*,
        b.booking_reference,
        mmt.result_code,
        mmt.result_description,
        mmt.mpesa_receipt_number
      FROM payments p
      JOIN bookings b ON p.booking_id = b.id
      LEFT JOIN mobile_money_transactions mmt ON p.id = mmt.payment_id
      WHERE p.transaction_id = $1
    `, [transaction_id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Payment not found' });
    }
    
    const payment = result.rows[0];
    
    res.json({
      payment_status: payment.status,
      booking_reference: payment.booking_reference,
      amount: payment.amount,
      paid_at: payment.paid_at,
      mpesa_receipt: payment.mpesa_receipt_number,
      transaction_id: payment.transaction_id
    });
    
  } catch (error) {
    console.error('Payment status check error:', error);
    res.status(500).json({ message: 'Internal server error' });
  } finally {
    client.release();
  }
});

module.exports = router;