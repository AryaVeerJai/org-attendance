const express = require('express');
const router = express.Router();
const locationController = require('../controllers/location.controller');
const authMiddleware = require('../middleware/auth.middleware');

// Protect all routes
router.use(authMiddleware.protect);

// Location update with rate limiting
router.post('/update', 
  authMiddleware.validateDevice,
  authMiddleware.checkLocationPermission,
  authMiddleware.locationRateLimit,
  locationController.updateLocation
);

// Get current location
router.get('/current/:employeeId?', 
  locationController.getCurrentLocation
);

// Get location history
router.get('/history', 
  locationController.getLocationHistory
);

// Sync offline locations
router.post('/sync', 
  locationController.syncLocations
);

// Admin/Manager routes
router.get('/live', 
  authMiddleware.restrictTo('manager', 'admin', 'super_admin'),
  locationController.getLiveLocations
);

router.get('/stats', 
  authMiddleware.restrictTo('manager', 'admin', 'super_admin'),
  locationController.getLocationStats
);

module.exports = router;