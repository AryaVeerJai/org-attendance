const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendance.controller');
const authMiddleware = require('../middleware/auth.middleware');

// Protect all routes
router.use(authMiddleware.protect);

// Employee routes
router.post('/mark', 
  authMiddleware.validateDevice,
  attendanceController.markAttendance
);

router.get('/current-status', 
  authMiddleware.validateDevice,
  attendanceController.getCurrentStatus
);

router.get('/history', 
  attendanceController.getHistory
);


router.post('/sync', 
  attendanceController.syncAttendance
);

// Admin/Manager routes
router.get('/today-summary', 
  authMiddleware.restrictTo('manager', 'admin', 'super_admin'),
  attendanceController.getTodaySummary
);

router.get('/:id', 
  attendanceController.getAttendanceByEmployee
);

router.patch('/:id', 
  authMiddleware.restrictTo('admin', 'super_admin'),
  attendanceController.updateAttendance
);

module.exports = router;