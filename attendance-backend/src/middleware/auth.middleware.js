const jwt = require('jsonwebtoken');
const { promisify } = require('util');
const User = require('../models/User.model');
const constants = require('../config/constants');
const { isBlocked } = require('../tenant/tenant');

// Protect routes - require authentication
exports.protect = async (req, res, next) => {
  console.log('Auth Middleware: Protecting route', req.originalUrl);
  try {
    // console.log('Auth Middleware: Protecting route', req.body);
    // console.log('Headers:', req.headers);
    let token;
    
    // 1) Get token from headers
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }
    // 2) Get token from cookies
    else if (req.cookies?.token) {
      token = req.cookies.token;
    }

    if (!token) {
      return res.status(401).json({
        status: 'error',
        message: 'You are not logged in. Please login to get access.',
      });
    }

    // 2) Verify token
    const decoded = await promisify(jwt.verify)(token, constants.JWT_SECRET);

    // 3) Check if user still exists
    const currentUser = await User.findById(decoded.id).select('+password');
    // console.log('Auth Middleware: Current User:', currentUser);
    if (!currentUser) {
      return res.status(401).json({
        status: 'error',
        message: 'The user belonging to this token no longer exists.',
      });
    }

    if (await isBlocked(currentUser._id)) {
      return res.status(401).json({ status: 'error', message: 'Your account has been deactivated. Please contact administrator.' });
    }

    // 4) Check if user changed password after token was issued
    if (currentUser.changedPasswordAfter(decoded.iat)) {
      return res.status(401).json({
        status: 'error',
        message: 'User recently changed password. Please login again.',
      });
    }

    // 5) Check if user is active
    if (!currentUser.active) {
      console.log('Auth Middleware: User is inactive');
      return res.status(401).json({
        status: 'error',
        message: 'Your account has been deactivated. Please contact administrator.',
      });
    }

    // Grant access to protected route
    req.user = currentUser;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid token. Please login again.',
      });
    }
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        status: 'error',
        message: 'Your token has expired. Please login again.',
      });
    }

    return res.status(500).json({
      status: 'error',
      message: 'Something went wrong. Please try again later.',
    });
  }
};

// Restrict to certain roles
exports.restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        status: 'error',
        message: 'You do not have permission to perform this action.',
      });
    }
    next();
  };
};

// Check if user is employee
exports.isEmployee = (req, res, next) => {
  if (req.user.role !== 'employee') {
    return res.status(403).json({
      status: 'error',
      message: 'This route is for employees only.',
    });
  }
  next();
};

// Check if user is manager or admin
exports.isManagerOrAdmin = (req, res, next) => {
  if (!['manager', 'admin', 'super_admin'].includes(req.user.role)) {
    return res.status(403).json({
      status: 'error',
      message: 'This route requires manager or admin privileges.',
    });
  }
  next();
};

// Device validation middleware
exports.validateDevice = async (req, res, next) => {
  console.log('Auth Middleware:', req.originalUrl);
  // console.log('Validating device for user:', req.body);
  try {
    const deviceId = req.headers['x-device-id'] || req.body.deviceId;
    // console.log('Device ID at 126:', deviceId);
    
    if (!deviceId) {
      return res.status(400).json({
        status: 'error',
        message: 'Device ID is required.',
      });
    }

    // Check if device is registered for this user
    const user = await User.findById(req.user.id);
    // console.log('User devices:', user.devices);
    const device = user.devices.find(d => d.deviceId === deviceId);
    
    if (!device) {
      console.log('Device not registered for user');
      return res.status(403).json({
        status: 'error',
        message: 'Device not registered. Please login again.',
      });
    }

    if (!device.isActive) {
      console.log('Device is deactivated');
      return res.status(403).json({
        status: 'error',
        message: 'Device is deactivated. Please contact administrator.',
      });
    }

    // Update device last active
    await user.updateDeviceInfo(deviceId, { lastActive: new Date() });
    
    req.deviceId = deviceId;
    next();
    console.log('Device validation passed');
  } catch (error) {
    console.error('Device validation error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Device validation failed.',
    });
  }
};

// Location permission check
exports.checkLocationPermission = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    
    if (!user.settings.locationTracking) {
      return res.status(403).json({
        status: 'error',
        message: 'Location tracking is disabled for your account.',
      });
    }

    next();
  } catch (error) {
    console.error('Location permission check error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Location permission check failed.',
    });
  }
};

// Rate limiting for location updates
exports.locationRateLimit = (req, res, next) => {
  // Implement custom rate limiting for location updates
  // This helps prevent abuse and reduces server load
  
  const rateLimitWindow = 30 * 1000; // 30 seconds
  const maxRequests = 10; // Max 10 requests per window
  
  // You can implement Redis-based rate limiting here
  // For now, we'll use a simple in-memory solution
  
  const userLimitKey = `location_limit_${req.user.id}`;
  const now = Date.now();
  
  // This is a simplified version - use Redis in production
  if (!req.app.locals.locationLimits) {
    req.app.locals.locationLimits = {};
  }
  
  if (!req.app.locals.locationLimits[userLimitKey]) {
    req.app.locals.locationLimits[userLimitKey] = {
      count: 1,
      resetTime: now + rateLimitWindow,
    };
  } else {
    if (now > req.app.locals.locationLimits[userLimitKey].resetTime) {
      // Reset window
      req.app.locals.locationLimits[userLimitKey] = {
        count: 1,
        resetTime: now + rateLimitWindow,
      };
    } else if (req.app.locals.locationLimits[userLimitKey].count >= maxRequests) {
      return res.status(429).json({
        status: 'error',
        message: 'Too many location updates. Please slow down.',
        retryAfter: Math.ceil(
          (req.app.locals.locationLimits[userLimitKey].resetTime - now) / 1000
        ),
      });
    } else {
      req.app.locals.locationLimits[userLimitKey].count++;
    }
  }
  
  next();
};