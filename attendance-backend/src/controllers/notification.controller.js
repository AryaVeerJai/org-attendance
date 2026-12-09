// ============================================================================
// controllers/notification.controller.js
// ============================================================================

const notificationService = require('../services/notification.service');
const User = require('../models/User.model');

// ============================================================================
// Register/Update Expo Push Token
// ============================================================================
exports.registerToken = (async (req, res, next) => {
  const { expoPushToken, deviceId, deviceName, deviceType } = req.body;

  if (!expoPushToken) {
    return next(new ('Expo push token is required', 400));
  }

  const user = await User.findById(req.user.id);

  if (!user) {
    return next(new ('User not found', 404));
  }

  // Find existing device or create new
  const deviceIndex = user.devices.findIndex(d => d.deviceId === deviceId);

  if (deviceIndex !== -1) {
    // Update existing device
    user.devices[deviceIndex].expoPushToken = expoPushToken;
    user.devices[deviceIndex].deviceName = deviceName || user.devices[deviceIndex].deviceName;
    user.devices[deviceIndex].deviceType = deviceType || user.devices[deviceIndex].deviceType;
    user.devices[deviceIndex].lastActive = new Date();
    user.devices[deviceIndex].isActive = true;
  } else {
    // Add new device
    user.devices.push({
      deviceId,
      deviceName: deviceName || 'Unknown Device',
      deviceType: deviceType || 'mobile',
      expoPushToken,
      isActive: true,
      lastActive: new Date(),
    });
  }

  await user.save({ validateBeforeSave: false });

  res.status(200).json({
    status: 'success',
    message: 'Push token registered successfully',
    data: {
      deviceId,
      tokenRegistered: true,
    },
  });
});

// ============================================================================
// Send Test Notification (to self)
// ============================================================================
exports.sendTestNotification = (async (req, res, next) => {
  const result = await notificationService.sendPushNotification({
    userId: req.user.id,
    title: 'Test Notification',
    body: 'This is a test notification from the attendance system',
    type: 'test',
    data: { 
      timestamp: new Date().toISOString(),
      sentBy: 'system',
    },
  });

  if (!result.success) {
    return next(new ('Failed to send test notification', 500));
  }

  res.status(200).json({
    status: 'success',
    message: 'Test notification sent successfully',
    data: result,
  });
});

// ============================================================================
// Send Notification to Specific User
// ============================================================================
exports.sendToUser = (async (req, res, next) => {
  const { employeeId, title, body, type, data } = req.body;

  if (!employeeId || !title || !body) {
    return next(new ('Employee ID, title, and body are required', 400));
  }

  const result = await notificationService.sendNotificationToEmployee({
    employeeId,
    title,
    body,
    type: type || 'custom',
    data: data || {},
  });

  if (!result.success) {
    return next(new (result.message || 'Failed to send notification', 400));
  }

  res.status(200).json({
    status: 'success',
    message: `Notification sent to employee ${employeeId}`,
    data: result,
  });
});

// ============================================================================
// Send Notification to Multiple Users
// ============================================================================
exports.sendToMultiple = (async (req, res, next) => {
  const { employeeIds, title, body, type, data } = req.body;

  if (!employeeIds || !Array.isArray(employeeIds) || employeeIds.length === 0) {
    return next(new ('Employee IDs array is required', 400));
  }

  if (!title || !body) {
    return next(new ('Title and body are required', 400));
  }

  const result = await notificationService.sendNotificationToMultiple({
    employeeIds,
    title,
    body,
    type: type || 'custom',
    data: data || {},
  });

  res.status(200).json({
    status: 'success',
    message: `Notifications sent to ${result.sent} users`,
    data: result,
  });
});

// ============================================================================
// Send Notification to Department
// ============================================================================
exports.sendToDepartment = (async (req, res, next) => {
  const { department, title, body, type, data } = req.body;

  if (!department || !title || !body) {
    return next(new ('Department, title, and body are required', 400));
  }

  const result = await notificationService.sendNotificationByDepartment({
    department,
    title,
    body,
    type: type || 'announcement',
    data: data || {},
  });

  if (!result.success) {
    return next(new (result.message || 'Failed to send notifications', 400));
  }

  res.status(200).json({
    status: 'success',
    message: `Notifications sent to ${department} department (${result.sent} users)`,
    data: result,
  });
});

// ============================================================================
// Send Notification to ALL Users (Admin only)
// ============================================================================
exports.sendToAll = (async (req, res, next) => {
  const { title, body, type, data } = req.body;

  if (!title || !body) {
    return next(new ('Title and body are required', 400));
  }

  const result = await notificationService.sendNotificationToAll({
    title,
    body,
    type: type || 'announcement',
    data: data || {},
  });

  res.status(200).json({
    status: 'success',
    message: `Notifications sent to all users (${result.sent} sent, ${result.failed} failed)`,
    data: result,
  });
});

// ============================================================================
// Send System Announcement (Admin only)
// ============================================================================
exports.sendAnnouncement = (async (req, res, next) => {
  const { title, body, target, data } = req.body;

  if (!title || !body) {
    return next(new ('Title and body are required', 400));
  }

  const result = await notificationService.sendSystemAnnouncement(
    title, 
    body, 
    target || 'all'
  );

  res.status(200).json({
    status: 'success',
    message: 'Announcement sent successfully',
    data: result,
  });
});

// ============================================================================
// Get Notification History (for user)
// ============================================================================
exports.getNotificationHistory = (async (req, res, next) => {
  // This is a placeholder - you'll need to implement notification storage
  // You can create a Notification model to store sent notifications
  
  res.status(200).json({
    status: 'success',
    message: 'Notification history retrieved',
    data: {
      notifications: [],
      count: 0,
    },
  });
});

// ============================================================================
// Update Notification Preferences
// ============================================================================
exports.updateNotificationPreferences = (async (req, res, next) => {
  const { shiftReminders, locationAlerts, systemAnnouncements } = req.body;

  const user = await User.findById(req.user.id);

  if (!user) {
    return next(new ('User not found', 404));
  }

  // Update notification preferences
  if (!user.settings) {
    user.settings = {};
  }
  if (!user.settings.notifications) {
    user.settings.notifications = {};
  }

  if (shiftReminders !== undefined) {
    user.settings.notifications.shiftReminders = shiftReminders;
  }
  if (locationAlerts !== undefined) {
    user.settings.notifications.locationAlerts = locationAlerts;
  }
  if (systemAnnouncements !== undefined) {
    user.settings.notifications.systemAnnouncements = systemAnnouncements;
  }

  await user.save({ validateBeforeSave: false });

  res.status(200).json({
    status: 'success',
    message: 'Notification preferences updated',
    data: {
      preferences: user.settings.notifications,
    },
  });
});

// ============================================================================
// Get Notification Statistics (Admin only)
// ============================================================================
exports.getNotificationStats = (async (req, res, next) => {
  // Get statistics about notifications sent
  const users = await User.find({ status: 'active' });
  
  const totalUsers = users.length;
  const usersWithTokens = users.filter(u => 
    u.devices && u.devices.some(d => d.expoPushToken && d.isActive)
  ).length;
  
  const totalDevices = users.reduce((acc, user) => {
    return acc + (user.devices?.filter(d => d.expoPushToken && d.isActive).length || 0);
  }, 0);

  res.status(200).json({
    status: 'success',
    data: {
      totalUsers,
      usersWithTokens,
      totalDevices,
      coverage: totalUsers > 0 ? ((usersWithTokens / totalUsers) * 100).toFixed(2) + '%' : '0%',
    },
  });
});