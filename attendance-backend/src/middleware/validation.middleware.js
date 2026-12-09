const { body, query, param, validationResult } = require('express-validator');

// Common validation rules
const commonValidators = {
  email: body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),

  password: body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long')
    .matches(/\d/)
    .withMessage('Password must contain at least one number')
    .matches(/[A-Z]/)
    .withMessage('Password must contain at least one uppercase letter'),

  employeeId: body('employeeId')
    .isString()
    .trim()
    .notEmpty()
    .withMessage('Employee ID is required')
    .isLength({ min: 3, max: 20 })
    .withMessage('Employee ID must be between 3 and 20 characters'),

  name: body('name')
    .isString()
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ min: 2, max: 50 })
    .withMessage('Name must be between 2 and 50 characters'),

  latitude: body('latitude')
    .isFloat({ min: -90, max: 90 })
    .withMessage('Latitude must be between -90 and 90'),

  longitude: body('longitude')
    .isFloat({ min: -180, max: 180 })
    .withMessage('Longitude must be between -180 and 180'),

  date: body('date')
    .isISO8601()
    .withMessage('Date must be in ISO8601 format'),

  dateQuery: query('date')
    .optional()
    .isISO8601()
    .withMessage('Date must be in ISO8601 format'),
};

// Validation middleware factory
const validate = (validations) => {
  return async (req, res, next) => {
    // Run all validations
    for (const validation of validations) {
      const result = await validation.run(req);
      if (result.errors.length) break;
    }

    // Check for validation errors
    const errors = validationResult(req);
    if (errors.isEmpty()) {
      return next();
    }

    // Format validation errors
    const formattedErrors = errors.array().map((err) => ({
      field: err.path,
      message: err.msg,
      value: err.value,
    }));

    res.status(400).json({
      status: 'error',
      message: 'Validation failed',
      errors: formattedErrors,
    });
  };
};

// Specific validation chains
const authValidators = {
  login: validate([
    commonValidators.email,
    commonValidators.password,
  ]),

  register: validate([
    commonValidators.employeeId,
    commonValidators.email,
    commonValidators.password,
    commonValidators.name,
    body('department')
      .isString()
      .trim()
      .notEmpty()
      .withMessage('Department is required'),
    body('position')
      .isString()
      .trim()
      .notEmpty()
      .withMessage('Position is required'),
    body('role')
      .optional()
      .isIn(['employee', 'manager', 'admin'])
      .withMessage('Invalid role'),
  ]),

  changePassword: validate([
    body('currentPassword')
      .notEmpty()
      .withMessage('Current password is required'),
    commonValidators.password,
  ]),

  forgotPassword: validate([
    commonValidators.email,
  ]),

  resetPassword: validate([
    commonValidators.password,
  ]),
};

const attendanceValidators = {
  markAttendance: validate([
    body('type')
      .isIn(['clock_in', 'clock_out', 'break_start', 'break_end'])
      .withMessage('Invalid attendance type'),
    commonValidators.latitude,
    commonValidators.longitude,
    body('accuracy')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Accuracy must be a positive number'),
  ]),

  getHistory: validate([
    commonValidators.dateQuery,
    query('startDate')
      .optional()
      .isISO8601()
      .withMessage('Start date must be in ISO8601 format'),
    query('endDate')
      .optional()
      .isISO8601()
      .withMessage('End date must be in ISO8601 format'),
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Page must be a positive integer'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage('Limit must be between 1 and 100'),
  ]),
};

const locationValidators = {
  updateLocation: validate([
    commonValidators.latitude,
    commonValidators.longitude,
    body('accuracy')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Accuracy must be a positive number'),
    body('speed')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Speed must be a positive number'),
    body('heading')
      .optional()
      .isFloat({ min: 0, max: 360 })
      .withMessage('Heading must be between 0 and 360'),
    body('batteryLevel')
      .optional()
      .isFloat({ min: 0, max: 100 })
      .withMessage('Battery level must be between 0 and 100'),
  ]),

  getLocationHistory: validate([
    query('startDate')
      .optional()
      .isISO8601()
      .withMessage('Start date must be in ISO8601 format'),
    query('endDate')
      .optional()
      .isISO8601()
      .withMessage('End date must be in ISO8601 format'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 1000 })
      .withMessage('Limit must be between 1 and 1000'),
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Page must be a positive integer'),
  ]),
};

const employeeValidators = {
  updateProfile: validate([
    commonValidators.name.optional(),
    body('phone')
      .optional()
      .isMobilePhone()
      .withMessage('Invalid phone number'),
  ]),

  createEmployee: validate([
    commonValidators.employeeId,
    commonValidators.email,
    commonValidators.password,
    commonValidators.name,
    body('department')
      .isString()
      .trim()
      .notEmpty()
      .withMessage('Department is required'),
    body('position')
      .isString()
      .trim()
      .notEmpty()
      .withMessage('Position is required'),
    body('role')
      .optional()
      .isIn(['employee', 'manager'])
      .withMessage('Invalid role'),
  ]),
};

const adminValidators = {
  importEmployees: validate([
    body('employees')
      .isArray()
      .withMessage('Employees must be an array'),
    body('employees.*.employeeId')
      .isString()
      .notEmpty()
      .withMessage('Employee ID is required for all employees'),
    body('employees.*.email')
      .isEmail()
      .withMessage('Valid email is required for all employees'),
    body('employees.*.name')
      .isString()
      .notEmpty()
      .withMessage('Name is required for all employees'),
  ]),

  generateReport: validate([
    query('startDate')
      .optional()
      .isISO8601()
      .withMessage('Start date must be in ISO8601 format'),
    query('endDate')
      .optional()
      .isISO8601()
      .withMessage('End date must be in ISO8601 format'),
    query('format')
      .optional()
      .isIn(['json', 'csv'])
      .withMessage('Format must be either json or csv'),
  ]),
};

// Custom validators
const customValidators = {
  isFutureDate: (value) => {
    const date = new Date(value);
    const now = new Date();
    return date > now;
  },

  isPastDate: (value) => {
    const date = new Date(value);
    const now = new Date();
    return date < now;
  },

  isValidTimeFormat: (value) => {
    const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
    return timeRegex.test(value);
  },

  isValidCoordinates: (lat, lng) => {
    return (
      lat >= -90 && lat <= 90 &&
      lng >= -180 && lng <= 180
    );
  },

  isValidDeviceId: (value) => {
    // Basic device ID validation
    const deviceIdRegex = /^[a-zA-Z0-9\-_]+$/;
    return deviceIdRegex.test(value) && value.length >= 10 && value.length <= 100;
  },
};

// Middleware to check if ID is valid MongoDB ObjectId
const isValidObjectId = (req, res, next) => {
  const { id } = req.params;
  
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid ID format',
    });
  }
  
  next();
};

// Middleware to check if employeeId exists
const employeeExists = async (req, res, next) => {
  try {
    const { employeeId } = req.params;
    
    const employee = await User.findOne({ employeeId });
    if (!employee) {
      return res.status(404).json({
        status: 'error',
        message: 'Employee not found',
      });
    }
    
    req.targetEmployee = employee;
    next();
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'Error checking employee existence',
    });
  }
};

// Middleware to validate file upload
const validateFileUpload = (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({
      status: 'error',
      message: 'No file uploaded',
    });
  }

  // Check file type
  const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg'];
  if (!allowedTypes.includes(req.file.mimetype)) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid file type. Only JPEG and PNG are allowed',
    });
  }

  // Check file size (5MB max)
  const maxSize = 5 * 1024 * 1024; // 5MB
  if (req.file.size > maxSize) {
    return res.status(400).json({
      status: 'error',
      message: 'File size exceeds 5MB limit',
    });
  }

  next();
};

module.exports = {
  validate,
  commonValidators,
  authValidators,
  attendanceValidators,
  locationValidators,
  employeeValidators,
  adminValidators,
  customValidators,
  isValidObjectId,
  employeeExists,
  validateFileUpload,
};