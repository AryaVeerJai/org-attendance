
// ============================================================================
// BACKEND: models/Notification.model.js
// ============================================================================

const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  employeeId: {
    type: String,
    required: true,
    index: true,
  },
  title: {
    type: String,
    required: true,
  },
  body: {
    type: String,
    required: true,
  },
  type: {
    type: String,
    enum: ['announcement', 'alert', 'reminder', 'attendance', 'custom'],
    default: 'custom',
  },
  data: {
    type: Object,
    default: {},
  },
  delivered: {
    type: Boolean,
    default: false,
  },
  deliveredAt: Date,
  read: {
    type: Boolean,
    default: false,
  },
  readAt: Date,
  priority: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium',
  },
  expiresAt: {
    type: Date,
    default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
  },
}, {
  timestamps: true,
});

notificationSchema.index({ employeeId: 1, delivered: 1, createdAt: -1 });
notificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Notification', notificationSchema);