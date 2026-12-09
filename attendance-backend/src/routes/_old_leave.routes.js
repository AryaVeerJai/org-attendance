const express = require('express');
const router = express.Router();
const leaveController = require('../controllers/leave.controller');
const authMiddleware = require('../middleware/auth.middleware');

// Protect all routes
router.use(authMiddleware.protect);

// Employee routes
router.get('/balance', leaveController.getBalance);
router.get('/requests', leaveController.getMyRequests);
router.post('/apply', leaveController.applyLeave);
router.post('/comp-off', leaveController.requestCompOff);
router.patch('/requests/:id/cancel', leaveController.cancelRequest);

// Manager / admin routes
router.get(
  '/pending',
  authMiddleware.restrictTo('manager', 'admin', 'super_admin'),
  leaveController.getPending
);
router.patch(
  '/requests/:id/review',
  authMiddleware.restrictTo('manager', 'admin', 'super_admin'),
  leaveController.reviewRequest
);

module.exports = router;
