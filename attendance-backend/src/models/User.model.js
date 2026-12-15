const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const validator = require('validator');

const userSchema = new mongoose.Schema(
  {
    employeeId: {
      type: String,
      required: [true, 'Employee ID is required'],
      unique: true,
      trim: true,
      // uppercase: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      validate: [validator.isEmail, 'Please provide a valid email'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 6,
      select: false,
    },
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    department: {
      type: String,
      required: [true, 'Department is required'],
      trim: true,
    },
    position: {
      type: String,
      required: [true, 'Position is required'],
      trim: true,
    },
    profileImage: {
      type: String,
      default: null,
    },
    role: {
      type: String,
      enum: ['employee', 'manager', 'admin', 'super_admin'],
      default: 'employee',
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'pending', 'suspended'],
      default: 'active',
    },
    shiftTimings: {
      start: {
        type: String,
        default: '09:30',
      },
      end: {
        type: String,
        default: '18:00',
      },
    },
    workingDays: {
      type: [Number], // 0 = Sunday, 1 = Monday, etc.
      default: [1, 2, 3, 4, 5], // Monday to Friday
    },
    locationRestriction: {
      enabled: {
        type: Boolean,
        default: false,
      },
      allowedLocations: [
        {
          latitude: Number,
          longitude: Number,
          radius: {
            type: Number,
            default: 100, // meters
          },
          name: String,
          address: String,
        },
      ],
    },
    devices: [
      {
        deviceId: String,
        deviceName: String,
        deviceType: String,
        fcmToken: String,
        expoPushToken: String,
        lastActive: Date,
        isActive: {
          type: Boolean,
          default: true,
        },
      },
    ],
    settings: {
      notifications: {
        shiftReminders: {
          type: Boolean,
          default: true,
        },
        locationAlerts: {
          type: Boolean,
          default: true,
        },
        attendanceUpdates: {
          type: Boolean,
          default: true,
        },
      },
      autoClockOut: {
        type: Boolean,
        default: false,
      },
      locationTracking: {
        type: Boolean,
        default: true,
      },
    },
    lastLogin: {
      type: Date,
    },
    active: {
      type: Boolean,
      default: true,
      // select: false,
    },
    expoPushToken: String,
    passwordChangedAt: Date,
    passwordResetToken: String,
    passwordResetExpires: Date,
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes
// userSchema.index({ employeeId: 1 });
// userSchema.index({ email: 1 });
userSchema.index({ department: 1 });
userSchema.index({ status: 1 });
userSchema.index({ 'devices.deviceId': 1 });

// Virtual for full name
userSchema.virtual('fullName').get(function () {
  return this.name;
});

// Pre-save middleware to hash password
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Update passwordChangedAt when password is modified
userSchema.pre('save', function (next) {
  if (!this.isModified('password') || this.isNew) return next();
  
  this.passwordChangedAt = Date.now() - 1000;
  next();
});

// Query middleware to filter out inactive users
userSchema.pre(/^find/, function (next) {
  this.find({ active: { $ne: false } });
  next();
});

// Instance method to check password
userSchema.methods.correctPassword = async function (candidatePassword, userPassword) {
  return await bcrypt.compare(candidatePassword, userPassword);
};

// Instance method to check if password was changed after JWT was issued
userSchema.methods.changedPasswordAfter = function (JWTTimestamp) {
  if (this.passwordChangedAt) {
    const changedTimestamp = parseInt(this.passwordChangedAt.getTime() / 1000, 10);
    return JWTTimestamp < changedTimestamp;
  }
  return false;
};

// Instance method to create password reset token
userSchema.methods.createPasswordResetToken = function () {
  const resetToken = crypto.randomBytes(32).toString('hex');
  
  this.passwordResetToken = crypto
    .createHash('sha256')
    .update(resetToken)
    .digest('hex');
    
  this.passwordResetExpires = Date.now() + 10 * 60 * 1000; // 10 minutes
  
  return resetToken;
};

// Instance method to update device info
userSchema.methods.updateDeviceInfo = function (deviceId, deviceInfo) {
  const deviceIndex = this.devices.findIndex(d => d.deviceId === deviceId);
  
  if (deviceIndex > -1) {
    this.devices[deviceIndex] = {
      ...this.devices[deviceIndex],
      ...deviceInfo,
      lastActive: new Date(),
    };
  } else {
    this.devices.push({
      deviceId,
      ...deviceInfo,
      lastActive: new Date(),
      isActive: true,
    });
  }
  
  // return this.save();
};

// Instance method to remove device
userSchema.methods.removeDevice = function (deviceId) {
  this.devices = this.devices.filter(d => d.deviceId !== deviceId);
  // return this.save();
};

const User = mongoose.model('User', userSchema);

module.exports = User;