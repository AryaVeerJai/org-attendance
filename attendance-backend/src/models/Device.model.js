const mongoose = require('mongoose');

const deviceSchema = new mongoose.Schema(
  {
    deviceId: {
      type: String,
      required: [true, 'Device ID is required'],
      unique: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
    },
    employeeId: {
      type: String,
      required: [true, 'Employee ID is required'],
      index: true,
    },
    deviceName: {
      type: String,
      trim: true,
    },
    deviceType: {
      type: String,
      enum: ['android', 'ios', 'web', 'unknown'],
      default: 'unknown',
    },
    deviceModel: {
      type: String,
      trim: true,
    },
    operatingSystem: {
      type: String,
      trim: true,
    },
    osVersion: {
      type: String,
      trim: true,
    },
    appVersion: {
      type: String,
      trim: true,
    },
    fcmToken: {
      type: String,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastActive: {
      type: Date,
      default: Date.now,
    },
    lastLocation: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: [Number], // [longitude, latitude]
      accuracy: Number,
      timestamp: Date,
      address: String,
    },
    batteryLevel: {
      type: Number,
      min: 0,
      max: 100,
    },
    isCharging: {
      type: Boolean,
      default: false,
    },
    networkType: {
      type: String,
      enum: ['wifi', 'cellular', 'ethernet', 'bluetooth', 'unknown', 'none'],
      default: 'unknown',
    },
    isMockLocation: {
      type: Boolean,
      default: false,
    },
    locationProvider: {
      type: String,
      enum: ['gps', 'network', 'fused', 'passive', 'unknown'],
      default: 'unknown',
    },
    screenResolution: {
      width: Number,
      height: Number,
    },
    deviceLanguage: {
      type: String,
      default: 'en',
    },
    timezone: {
      type: String,
      default: 'UTC',
    },
    pushNotificationsEnabled: {
      type: Boolean,
      default: true,
    },
    locationTrackingEnabled: {
      type: Boolean,
      default: true,
    },
    backgroundLocationEnabled: {
      type: Boolean,
      default: false,
    },
    sessionId: {
      type: String,
      index: true,
    },
    metadata: mongoose.Schema.Types.Mixed,
    lastError: {
      type: String,
      trim: true,
    },
    errorCount: {
      type: Number,
      default: 0,
    },
    connectionEvents: [
      {
        type: {
          type: String,
          enum: ['connected', 'disconnected', 'reconnected'],
        },
        timestamp: Date,
        networkType: String,
        batteryLevel: Number,
      },
    ],
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes
deviceSchema.index({ user: 1, deviceId: 1 });
deviceSchema.index({ lastActive: -1 });
deviceSchema.index({ isActive: 1 });
deviceSchema.index({ 'lastLocation.coordinates': '2dsphere' });
deviceSchema.index({ employeeId: 1, lastActive: -1 });

// Virtual for isOnline (device was active in last 5 minutes)
deviceSchema.virtual('isOnline').get(function () {
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
  return this.lastActive > fiveMinutesAgo;
});

// Virtual for battery status
deviceSchema.virtual('batteryStatus').get(function () {
  if (!this.batteryLevel) return 'unknown';
  
  if (this.batteryLevel >= 80) return 'high';
  if (this.batteryLevel >= 20) return 'medium';
  if (this.batteryLevel > 5) return 'low';
  return 'critical';
});

// Pre-save middleware
deviceSchema.pre('save', function (next) {
  // Update lastActive timestamp
  this.lastActive = new Date();
  
  // Reset error count if device is active
  if (this.isActive && this.errorCount > 0) {
    this.errorCount = 0;
    this.lastError = null;
  }
  
  next();
});

// Static method to get active devices for user
deviceSchema.statics.getActiveDevices = function (userId) {
  return this.find({
    user: userId,
    isActive: true,
  }).sort({ lastActive: -1 });
};

// Static method to update device location
deviceSchema.statics.updateDeviceLocation = async function (deviceId, locationData) {
  const updateData = {
    lastActive: new Date(),
    lastLocation: {
      type: 'Point',
      coordinates: [locationData.longitude, locationData.latitude],
      accuracy: locationData.accuracy,
      timestamp: new Date(),
      address: locationData.address,
    },
    batteryLevel: locationData.batteryLevel,
    isCharging: locationData.isCharging,
    networkType: locationData.networkType,
    isMockLocation: locationData.isMock || false,
    locationProvider: locationData.provider || 'unknown',
  };

  return this.findOneAndUpdate(
    { deviceId },
    updateData,
    { new: true, upsert: false }
  );
};

// Static method to record connection event
deviceSchema.statics.recordConnectionEvent = async function (deviceId, eventType, data = {}) {
  const device = await this.findOne({ deviceId });
  
  if (device) {
    device.connectionEvents.push({
      type: eventType,
      timestamp: new Date(),
      networkType: data.networkType || 'unknown',
      batteryLevel: data.batteryLevel,
    });
    
    // Keep only last 100 connection events
    if (device.connectionEvents.length > 100) {
      device.connectionEvents = device.connectionEvents.slice(-100);
    }
    
    await device.save();
  }
  
  return device;
};

// Static method to deactivate old devices
deviceSchema.statics.deactivateOldDevices = function (days = 30) {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - days);
  
  return this.updateMany(
    {
      lastActive: { $lt: cutoffDate },
      isActive: true,
    },
    {
      $set: { isActive: false },
    }
  );
};

// Instance method to check if location is recent
deviceSchema.methods.isLocationRecent = function (maxAgeMinutes = 5) {
  if (!this.lastLocation || !this.lastLocation.timestamp) {
    return false;
  }
  
  const cutoff = new Date(Date.now() - maxAgeMinutes * 60 * 1000);
  return this.lastLocation.timestamp > cutoff;
};

// Instance method to get formatted device info
deviceSchema.methods.getDeviceInfo = function () {
  return {
    deviceId: this.deviceId,
    deviceName: this.deviceName,
    deviceType: this.deviceType,
    deviceModel: this.deviceModel,
    osVersion: this.operatingSystem + ' ' + (this.osVersion || ''),
    appVersion: this.appVersion,
    isOnline: this.isOnline,
    lastActive: this.lastActive,
    batteryLevel: this.batteryLevel,
    batteryStatus: this.batteryStatus,
    isCharging: this.isCharging,
    networkType: this.networkType,
    locationTrackingEnabled: this.locationTrackingEnabled,
    backgroundLocationEnabled: this.backgroundLocationEnabled,
    pushNotificationsEnabled: this.pushNotificationsEnabled,
  };
};

const Device = mongoose.model('Device', deviceSchema);

module.exports = Device;