const crypto = require('crypto');
const jwt = require('jsonwebtoken');

// Generate unique booking reference
const generateBookingReference = () => {
  const timestamp = Date.now().toString(36);
  const random = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `TB${timestamp}${random}`.substring(0, 12);
};

// Generate JWT token
const generateJWT = (userId, role) => {
  return jwt.sign(
    { userId, role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '7d' }
  );
};

// Format Tanzanian phone number
const formatTanzanianPhone = (phone) => {
  // Remove any spaces, hyphens, or plus signs
  let cleaned = phone.replace(/[\s\-\+]/g, '');
  
  // If starts with 0, replace with 255
  if (cleaned.startsWith('0')) {
    cleaned = '255' + cleaned.substring(1);
  }
  
  // If doesn't start with 255, add it
  if (!cleaned.startsWith('255')) {
    cleaned = '255' + cleaned;
  }
  
  return cleaned;
};

// Calculate distance between two points (Haversine formula)
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Radius of the Earth in kilometers
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c; // Distance in kilometers
  return Math.round(distance * 100) / 100;
};

const deg2rad = (deg) => {
  return deg * (Math.PI / 180);
};

// Format currency (Tanzanian Shillings)
const formatCurrency = (amount, includeSymbol = true) => {
  const formatted = new Intl.NumberFormat('sw-TZ', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(amount);
  
  return includeSymbol ? `TZS ${formatted}` : formatted;
};

// Generate random string
const generateRandomString = (length = 10) => {
  return crypto.randomBytes(Math.ceil(length / 2))
    .toString('hex')
    .slice(0, length);
};

// Validate Tanzanian phone number
const isValidTanzanianPhone = (phone) => {
  const phoneRegex = /^(\+255|255|0)[67]\d{8}$/;
  return phoneRegex.test(phone.replace(/[\s\-]/g, ''));
};

// Get time greeting based on hour
const getTimeGreeting = (hour, language = 'en') => {
  if (language === 'sw') {
    if (hour < 12) return 'Habari za asubuhi';
    if (hour < 17) return 'Habari za mchana';
    return 'Habari za jioni';
  } else {
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }
};

// Parse date safely
const parseDate = (dateString) => {
  const date = new Date(dateString);
  return isNaN(date.getTime()) ? null : date;
};

// Get days difference
const getDaysDifference = (date1, date2) => {
  const oneDay = 24 * 60 * 60 * 1000;
  return Math.round(Math.abs((date1 - date2) / oneDay));
};

module.exports = {
  generateBookingReference,
  generateJWT,
  formatTanzanianPhone,
  calculateDistance,
  formatCurrency,
  generateRandomString,
  isValidTanzanianPhone,
  getTimeGreeting,
  parseDate,
  getDaysDifference
};