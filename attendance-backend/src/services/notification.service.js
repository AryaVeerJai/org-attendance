const nodemailer = require('nodemailer');
const User = require('../models/User.model');
const socketService = require('./socket.service');

// Email transporter configuration
const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: process.env.EMAIL_PORT,
    secure: process.env.EMAIL_SECURE === 'true',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
};

// Send email
const sendEmail = async ({ email, subject, template, data }) => {
  try {
    const transporter = createTransporter();

    // Email templates
    const templates = {
      welcome: `
        <h1>Welcome to Attendance Tracking System</h1>
        <p>Hello ${data.name},</p>
        <p>Your account has been created successfully.</p>
        <p><strong>Employee ID:</strong> ${data.employeeId}</p>
        <p><strong>Department:</strong> ${data.department}</p>
        <p><strong>Position:</strong> ${data.position}</p>
        <p>Please download the mobile app and login with your credentials.</p>
        <p>Best regards,<br>Attendance System Team</p>
      `,
      'password-reset': `
        <h1>Password Reset Request</h1>
        <p>Hello ${data.name},</p>
        <p>You requested to reset your password. Click the link below to reset:</p>
        <p><a href="${data.resetURL}">Reset Password</a></p>
        <p>This link is valid for 10 minutes.</p>
        <p>If you didn't request this, please ignore this email.</p>
        <p>Best regards,<br>Attendance System Team</p>
      `,
      'attendance-alert': `
        <h1>Attendance Alert</h1>
        <p>Hello ${data.name},</p>
        <p>${data.message}</p>
        <p><strong>Date:</strong> ${data.date}</p>
        <p><strong>Time:</strong> ${data.time}</p>
        <p><strong>Location:</strong> ${data.location}</p>
        <p>Best regards,<br>Attendance System Team</p>
      `,
    };

    const html = templates[template] || subject;

    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: email,
      subject,
      html,
    };

    await transporter.sendMail(mailOptions);
    console.log(`Email sent to ${email}`);
    
    return true;
  } catch (error) {
    console.error('Email sending error:', error);
    return false;
  }
};

// Send push notification
const sendNotification = async ({ userId, title, body, type, data = {} }) => {
  try {
    const user = await User.findById(userId);
    
    if (!user || !user.devices || user.devices.length === 0) {
      return false;
    }

    // Filter active devices with FCM tokens
    const devices = user.devices.filter(
      device => device.isActive && device.fcmToken
    );

    if (devices.length === 0) {
      return false;
    }

    // Send socket notification
    socketService.sendNotification(user.employeeId, 'notification', {
      title,
      body,
      type,
      data,
      timestamp: new Date().toISOString(),
    });

    // For actual push notifications, you would integrate with FCM/APNS here
    // This is a placeholder for FCM implementation
    
    /*
    const fcmTokens = devices.map(device => device.fcmToken);
    
    const message = {
      notification: {
        title,
        body,
      },
      data: {
        type,
        ...data,
        timestamp: new Date().toISOString(),
      },
      tokens: fcmTokens,
    };

    // Send using Firebase Admin SDK
    const response = await admin.messaging().sendEachForMulticast(message);
    console.log('Push notifications sent:', response.successCount);
    */

    return true;
  } catch (error) {
    console.error('Send notification error:', error);
    return false;
  }
};

// Send shift reminder
const sendShiftReminder = async () => {
  try {
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    const currentDay = now.getDay(); // 0 = Sunday, 1 = Monday, etc.

    // Find users who should be working today
    const users = await User.find({
      status: 'active',
      workingDays: currentDay,
      'settings.notifications.shiftReminders': true,
    });

    for (const user of users) {
      const shiftStart = user.shiftTimings.start.split(':');
      const shiftStartHour = parseInt(shiftStart[0]);
      const shiftStartMinute = parseInt(shiftStart[1]);

      // Send reminder 15 minutes before shift
      if (
        currentHour === shiftStartHour &&
        currentMinute === shiftStartMinute - 15
      ) {
        await sendNotification({
          userId: user._id,
          title: 'Shift Reminder',
          body: `Your shift starts in 15 minutes at ${user.shiftTimings.start}`,
          type: 'shift_reminder',
          data: {
            shiftStart: user.shiftTimings.start,
            shiftEnd: user.shiftTimings.end,
          },
        });
      }
    }

    return true;
  } catch (error) {
    console.error('Send shift reminder error:', error);
    return false;
  }
};

// Send location alert
const sendLocationAlert = async (userId, message, location) => {
  try {
    await sendNotification({
      userId,
      title: 'Location Alert',
      body: message,
      type: 'location_alert',
      data: {
        location,
        timestamp: new Date().toISOString(),
      },
    });

    return true;
  } catch (error) {
    console.error('Send location alert error:', error);
    return false;
  }
};

// Send system announcement
const sendSystemAnnouncement = async (title, body, target = 'all') => {
  try {
    let users;
    
    if (target === 'all') {
      users = await User.find({ status: 'active' });
    } else if (target === 'department') {
      users = await User.find({ department: target, status: 'active' });
    } else {
      users = await User.find({ _id: target, status: 'active' });
    }

    for (const user of users) {
      await sendNotification({
        userId: user._id,
        title,
        body,
        type: 'system_announcement',
        data: {
          timestamp: new Date().toISOString(),
        },
      });
    }

    // Also broadcast via socket
    socketService.broadcastAnnouncement({
      title,
      body,
      target,
    });

    return true;
  } catch (error) {
    console.error('Send system announcement error:', error);
    return false;
  }
};

module.exports = {
  sendEmail,
  sendNotification,
  sendShiftReminder,
  sendLocationAlert,
  sendSystemAnnouncement,
};