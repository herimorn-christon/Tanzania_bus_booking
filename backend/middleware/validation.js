const { body, validationResult } = require('express-validator');

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      message: 'Validation failed',
      errors: errors.array()
    });
  }
  next();
};

// User validation rules
const userRegistrationValidation = [
  body('first_name')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('First name must be between 2-100 characters'),
  body('last_name')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Last name must be between 2-100 characters'),
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email'),
  body('phone')
    .matches(/^(\+255|0)[67]\d{8}$/)
    .withMessage('Please provide a valid Tanzanian phone number'),
  body('password')
    .isLength({ min: 8 })
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must be at least 8 characters with uppercase, lowercase, and number')
];

const userLoginValidation = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email'),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
];

// Booking validation rules
const bookingValidation = [
  body('trip_id')
    .isUUID()
    .withMessage('Valid trip ID required'),
  body('passenger_name')
    .trim()
    .isLength({ min: 2, max: 200 })
    .withMessage('Passenger name must be between 2-200 characters'),
  body('passenger_phone')
    .matches(/^(\+255|0)[67]\d{8}$/)
    .withMessage('Please provide a valid Tanzanian phone number'),
  body('passenger_email')
    .optional()
    .isEmail()
    .normalizeEmail(),
  body('seat_numbers')
    .isArray({ min: 1 })
    .withMessage('At least one seat must be selected'),
  body('seat_numbers.*')
    .isString()
    .withMessage('Seat numbers must be strings')
];

// Route validation rules
const routeValidation = [
  body('route_name')
    .trim()
    .isLength({ min: 5, max: 255 })
    .withMessage('Route name must be between 5-255 characters'),
  body('origin')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Origin must be between 2-100 characters'),
  body('destination')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Destination must be between 2-100 characters'),
  body('distance_km')
    .isFloat({ min: 1 })
    .withMessage('Distance must be a positive number'),
  body('estimated_duration_hours')
    .isFloat({ min: 0.5 })
    .withMessage('Duration must be at least 0.5 hours'),
  body('base_fare')
    .isFloat({ min: 1000 })
    .withMessage('Base fare must be at least 1000 TZS')
];

// Bus validation rules
const busValidation = [
  body('bus_number')
    .trim()
    .isLength({ min: 3, max: 50 })
    .withMessage('Bus number must be between 3-50 characters'),
  body('plate_number')
    .trim()
    .matches(/^T\d{3}[A-Z]{3}$/)
    .withMessage('Please provide a valid Tanzanian plate number (e.g., T123ABC)'),
  body('bus_type')
    .isIn(['normal', 'executive', 'luxury'])
    .withMessage('Bus type must be normal, executive, or luxury'),
  body('capacity')
    .isInt({ min: 10, max: 60 })
    .withMessage('Capacity must be between 10-60 seats')
];

module.exports = {
  handleValidationErrors,
  userRegistrationValidation,
  userLoginValidation,
  bookingValidation,
  routeValidation,
  busValidation
};