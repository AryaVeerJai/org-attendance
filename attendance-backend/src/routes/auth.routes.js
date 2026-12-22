const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const authMiddleware = require('../middleware/auth.middleware');
const { oneSeat } = require('../tenant/seats');

// Public routes
router.post('/login', authController.login);
router.post('/forgot-password', authController.forgotPassword);
router.patch('/reset-password/:token', authController.resetPassword);

// Protected routes
router.use(authMiddleware.protect);

router.post('/logout', authController.logout);
router.get('/me', authController.getMe);
router.patch('/update-profile', authController.updateProfile);
router.patch('/change-password', authController.changePassword);
router.post('/validate-device', authController.validateDevice);
router.post('/refresh-token', authController.refreshToken);

// Admin only routes
router.use(authMiddleware.restrictTo('admin', 'super_admin'));
router.post('/register', oneSeat, authController.register);

module.exports = router;