const { isBlocked } = require('../tenant/tenant');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User.model');
const constants = require('../config/constants');
const { sendEmail } = require('../services/notification.service');
const { getNextEmployeeId } = require('../services/employeeId.service');

// Generate JWT token
const signToken = (id) => {
  return jwt.sign({ id }, constants.JWT_SECRET, {
    expiresIn: constants.JWT_EXPIRES_IN,
  });
};

// Create and send token
const createSendToken = (user, statusCode, res) => {
  const token = signToken(user._id);
  
  // Cookie options
  const cookieOptions = {
    expires: new Date(
      Date.now() + constants.JWT_COOKIE_EXPIRES_IN * 24 * 60 * 60 * 1000
    ),
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
  };

  // Remove password from output
  user.password = undefined;

  res.status(statusCode).json({
    status: 'success',
    token,
    data: {
      user,
    },
  });
};

// @desc    Register new employee (Admin only)
// @route   POST /api/auth/register
// @access  Private/Admin
exports.register = async (req, res) => {
  try {
    const {
      email,
      password,
      name,
      phone,
      department,
      position,
      role,
      shiftTimings,
      workingDays,
    } = req.body;

    // Only a super admin may create admin accounts
    if (['admin', 'super_admin'].includes(role) && req.user.role !== 'super_admin') {
      return res.status(403).json({ status: 'error', message: 'Only a super admin can create admins.' });
    }

    // Check whether email already exists.
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(400).json({
        status: 'error',
        message: 'Email already exists.',
      });
    }

    // Generate employee ID automatically.
    const employeeId = await getNextEmployeeId();

    // Create new employee.
    const newUser = await User.create({
      employeeId,
      email,
      password,
      name,
      phone,
      department,
      position,
      role: role || 'employee',
      shiftTimings: shiftTimings || {
        start: '09:30',
        end: '18:00',
      },
      workingDays: workingDays || [1, 2, 3, 4, 5],
      status: 'active',
    });

    // Send welcome email.
    await sendEmail({
      email: newUser.email,
      subject: 'Welcome to Attendance System',
      template: 'welcome',
      data: {
        name: newUser.name,
        employeeId: newUser.employeeId,
        department: newUser.department,
        position: newUser.position,
      },
    });

    return res.status(201).json({
      status: 'success',
      message: 'Employee registered successfully',
      data: {
        user: {
          id: newUser._id,
          employeeId: newUser.employeeId,
          name: newUser.name,
          email: newUser.email,
          department: newUser.department,
          position: newUser.position,
          role: newUser.role,
        },
      },
    });

  } catch (error) {
    console.error('Registration error:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Error registering employee',
      error:
        process.env.NODE_ENV === 'development'
          ? error.message
          : undefined,
    });
  }
};

// @desc    Login employee
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res) => {
  // console.log('Login request body 128:', req.body.deviceInfo);
  try {
    const { email, password, deviceId, deviceInfo } = req.body;
    // console.log('Login attempt for email: 131', deviceInfo);

    // 1) Check if email and password exist
    if (!email || !password) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide email and password.',
      });
    }

    // 2) Check if user exists && password is correct
    const user = await User.findOne({ email }).select('+password');
    // console.log('Found user:', user);

    if (!user || !(await user.correctPassword(password, user.password))) {
      return res.status(401).json({
        status: 'error',
        message: 'Incorrect email or password.',
      });
    }

    if (await isBlocked(user._id)) {
      return res.status(403).json({ status: 'error', message: 'Your account has been deactivated. Please contact administrator.' });
    }

    // 3) Check if user is active
    if (user.status !== 'active') {
      return res.status(401).json({
        status: 'error',
        message: `Your account is ${user.status}. Please contact administrator.`,
      });
    }

    // 4) Update device information if provided
    // console.log('Updating device info for deviceId:', deviceInfo);
    if (deviceId && deviceInfo) {
      user.updateDeviceInfo(deviceId, deviceInfo); // No await, just updates fields
    }

    // 5) Update last login
    user.lastLogin = new Date();
    await user.save(); // Single save operation

    // 6) If everything ok, send token to client
    createSendToken(user, 200, res);
  } catch (error) {
    // console.error('Login error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error during login',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Logout employee
// @route   POST /api/auth/logout
// @access  Private
exports.logout = async (req, res) => {
  try {
    const { deviceId } = req.body;

    if (deviceId) {
      // Remove the device from user's devices array
      await req.user.removeDevice(deviceId);
    }

    res.status(200).json({
      status: 'success',
      message: 'Logged out successfully',
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error during logout',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Get current logged in user
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-__v');

    res.status(200).json({
      status: 'success',
      data: {
        user,
      },
    });
  } catch (error) {
    console.error('Get me error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error fetching user data',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Update user profile
// @route   PATCH /api/auth/update-profile
// @access  Private
exports.updateProfile = async (req, res) => {
  try {
    const { name, phone, settings } = req.body;

    // Filter allowed fields
    const allowedUpdates = {};
    if (name) allowedUpdates.name = name;
    if (phone) allowedUpdates.phone = phone;
    if (settings) allowedUpdates.settings = settings;

    // Update user
    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      allowedUpdates,
      {
        new: true,
        runValidators: true,
      }
    ).select('-password -__v');

    res.status(200).json({
      status: 'success',
      message: 'Profile updated successfully',
      data: {
        user: updatedUser,
      },
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error updating profile',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Change password
// @route   PATCH /api/auth/change-password
// @access  Private
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    // 1) Get user from collection
    const user = await User.findById(req.user.id).select('+password');

    // 2) Check if current password is correct
    if (!(await user.correctPassword(currentPassword, user.password))) {
      return res.status(401).json({
        status: 'error',
        message: 'Your current password is wrong.',
      });
    }

    // 3) Update password
    user.password = newPassword;
    await user.save();

    // 4) Log user in, send JWT
    createSendToken(user, 200, res);
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error changing password',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Forgot password
// @route   POST /api/auth/forgot-password
// @access  Public
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    // 1) Get user based on email
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'There is no user with that email address.',
      });
    }

    // 2) Generate random reset token
    const resetToken = user.createPasswordResetToken();
    await user.save({ validateBeforeSave: false });

    // 3) Send it to user's email
    const resetURL = `${process.env.FRONTEND_URL}/reset-password/${resetToken}`;

    try {
      await sendEmail({
        email: user.email,
        subject: 'Your password reset token (valid for 10 minutes)',
        template: 'password-reset',
        data: {
          name: user.name,
          resetURL,
        },
      });

      res.status(200).json({
        status: 'success',
        message: 'Token sent to email!',
      });
    } catch (error) {
      user.passwordResetToken = undefined;
      user.passwordResetExpires = undefined;
      await user.save({ validateBeforeSave: false });

      return res.status(500).json({
        status: 'error',
        message: 'There was an error sending the email. Try again later.',
      });
    }
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error processing forgot password request',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Reset password
// @route   PATCH /api/auth/reset-password/:token
// @access  Public
exports.resetPassword = async (req, res) => {
  try {
    // 1) Get user based on token
    const hashedToken = crypto
      .createHash('sha256')
      .update(req.params.token)
      .digest('hex');

    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: Date.now() },
    });

    // 2) If token has not expired, and there is user, set new password
    if (!user) {
      return res.status(400).json({
        status: 'error',
        message: 'Token is invalid or has expired.',
      });
    }

    // 3) Update password
    user.password = req.body.password;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    // 4) Log the user in, send JWT
    createSendToken(user, 200, res);
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error resetting password',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Refresh token
// @route   POST /api/auth/refresh-token
// @access  Private
exports.refreshToken = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return res.status(401).json({
        status: 'error',
        message: 'User not found.',
      });
    }

    createSendToken(user, 200, res);
  } catch (error) {
    console.error('Refresh token error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error refreshing token',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Validate device
// @route   POST /api/auth/validate-device
// @access  Private
exports.validateDevice = async (req, res) => {
  try {
    const { deviceId, deviceInfo } = req.body;

    if (!deviceId) {
      return res.status(400).json({
        status: 'error',
        message: 'Device ID is required.',
      });
    }

    await req.user.updateDeviceInfo(deviceId, deviceInfo);

    res.status(200).json({
      status: 'success',
      message: 'Device validated successfully',
    });
  } catch (error) {
    console.error('Validate device error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error validating device',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

exports.createSendToken = createSendToken;