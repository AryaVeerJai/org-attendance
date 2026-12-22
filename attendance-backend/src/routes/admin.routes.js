const express = require('express');
const router = express.Router();
const adminController = require('../controllers/admin.controller');
const authMiddleware = require('../middleware/auth.middleware');
const { oneSeat, importSeats } = require('../tenant/seats');

// Protect all routes and restrict to admin/super_admin
router.use(authMiddleware.protect);
router.use(authMiddleware.restrictTo('admin', 'super_admin'));

// Dashboard statistics
router.get('/dashboard/stats', adminController.getDashboardStats);

// Employee management
router.get('/employees/search', adminController.searchEmployees);
router.post('/employees/import', importSeats, adminController.importEmployees);
router.get('/employees/export', adminController.exportEmployees);

// Attendance reports
router.get('/reports/attendance', adminController.getAttendanceReport);
router.get('/reports/location', adminController.getLocationReport);
router.get('/reports/productivity', adminController.getProductivityReport);

// System settings
router.get('/settings', adminController.getSystemSettings);
router.patch('/settings', adminController.updateSystemSettings);

// Backup and restore
// router.post('/backup', adminController.createBackup);
// router.post('/restore', adminController.restoreBackup);

// Logs and monitoring
// router.get('/logs/access', adminController.getAccessLogs);
// router.get('/logs/error', adminController.getErrorLogs);
// router.get('/monitoring/system', adminController.getSystemMetrics);

// Bulk operations
router.post('/attendance/bulk-update', adminController.bulkUpdateAttendance);
// router.post('/employees/bulk-update', adminController.bulkUpdateEmployees);

// Super admin only routes
router.use(authMiddleware.restrictTo('super_admin'));

router.post('/create-admin', oneSeat, adminController.createAdmin);
// router.get('/all-settings', adminController.getAllSettings);
router.delete('/purge-old-data', adminController.purgeOldData);

module.exports = router;