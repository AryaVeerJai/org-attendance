// ============================================================================
// routes/notification.routes.js
// ============================================================================

const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notification.controller');
const authMiddleware = require('../middleware/auth.middleware');

// ============================================================================
// Protected routes (All authenticated users)
// ============================================================================
router.use(authMiddleware.protect);

// Register/Update Expo Push Token (All authenticated users can register their device)
router.post('/register-token', notificationController.registerToken);

// Test notification (Send to self)
router.post('/test', notificationController.sendTestNotification);

// Get user's notification history (if you want to implement this)
router.get('/history', notificationController.getNotificationHistory);

// Update notification preferences
router.patch('/preferences', notificationController.updateNotificationPreferences);

// ============================================================================
// Admin/Manager routes (Restricted)
// ============================================================================
router.use(authMiddleware.restrictTo('admin', 'super_admin', 'manager'));

// Send notification to specific user
router.post('/send-to-user', notificationController.sendToUser);

// Send notification to multiple users
router.post('/send-to-multiple', notificationController.sendToMultiple);

// Send notification to department
router.post('/send-to-department', notificationController.sendToDepartment);

// ============================================================================
// Admin only routes
// ============================================================================
router.use(authMiddleware.restrictTo('admin', 'super_admin'));

// Send notification to ALL users (Admin only)
router.post('/send-to-all', notificationController.sendToAll);

// Get notification statistics (Admin only)
router.get('/stats', notificationController.getNotificationStats);

// Send system announcement (Admin only)
router.post('/announcement', notificationController.sendAnnouncement);

module.exports = router;