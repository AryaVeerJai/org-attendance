const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Employee is required'],
    },
    employeeId: {
      type: String,
      required: [true, 'Employee ID is required'],
    },
    date: {
      type: Date,
      required: [true, 'Date is required'],
      index: true,
    },
    clockIn: {
      time: {
        type: Date,
        required: [true, 'Clock in time is required'],
      },
      location: {
        type: {
          type: String,
          enum: ['Point'],
          // default: 'Point',
        },
        coordinates: {
          type: [Number], // [longitude, latitude]
          required: [true, 'Clock in location coordinates are required'],
        },
      },
      address: String,
      accuracy: Number,
      batteryLevel: Number,
      isBackground: {
        type: Boolean,
        default: false,
      },
      deviceInfo: {
        deviceId: String,
        deviceName: String,
        deviceType: String,
        osVersion: String,
      },
    },
    clockOut: {
      time: Date,
      location: {
        type: {
          type: String,
          enum: ['Point'],
          // default: 'Point',
        },
        coordinates: [Number],
      },
      address: String,
      accuracy: Number,
      batteryLevel: Number,
      isBackground: {
        type: Boolean,
        default: false,
      },
      deviceInfo: {
        deviceId: String,
        deviceName: String,
        deviceType: String,
        osVersion: String,
      },
    },
    breaks: [
      {
        start: {
          time: Date,
          location: {
            type: {
              type: String,
              enum: ['Point'],
              default: 'Point',
            },
            coordinates: [Number],
          },
          address: String,
        },
        end: {
          time: Date,
          location: {
            type: {
              type: String,
              enum: ['Point'],
              default: 'Point',
            },
            coordinates: [Number],
          },
          address: String,
        },
        duration: Number, // in minutes
        type: {
          type: String,
          enum: ['lunch', 'short', 'personal', 'other'],
          default: 'short',
        },
      },
    ],
    totalHours: {
      type: Number, // in hours
      default: 0,
    },
    breakHours: {
      type: Number, // in hours
      default: 0,
    },
    netHours: {
      type: Number, // in hours
      default: 0,
    },
    status: {
      type: String,
      enum: ['present', 'absent', 'half-day', 'leave', 'holiday', 'weekend'],
      default: 'present',
    },
    attendanceStatus: {
      type: String,
      enum: ['clocked_in', 'clocked_out', 'on_break', 'offline'],
      default: 'clocked_out',
    },
    notes: String,
    isLate: {
      type: Boolean,
      default: false,
    },
    lateMinutes: {
      type: Number,
      default: 0,
    },
    isEarlyLeave: {
      type: Boolean,
      default: false,
    },
    earlyLeaveMinutes: {
      type: Number,
      default: 0,
    },
    overtimeHours: {
      type: Number,
      default: 0,
    },
    isAutoClockOut: {
      type: Boolean,
      default: false,
    },
    locationAccuracy: {
      type: String,
      enum: ['high', 'medium', 'low'],
      default: 'medium',
    },
    synced: {
      type: Boolean,
      default: true,
    },
    syncAttempts: {
      type: Number,
      default: 0,
    },
    lastSyncAt: Date,
    metadata: mongoose.Schema.Types.Mixed,
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes
attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });
attendanceSchema.index({ date: 1 });
attendanceSchema.index({ employeeId: 1, date: 1 });
attendanceSchema.index({ status: 1 });
attendanceSchema.index({ 'clockIn.location': '2dsphere' });
attendanceSchema.index({ 'clockOut.location': '2dsphere' });
attendanceSchema.index({ attendanceStatus: 1 });
attendanceSchema.index({ createdAt: 1 });

// Virtual for formatted date
attendanceSchema.virtual('formattedDate').get(function () {
  return this.date.toISOString().split('T')[0];
});

// Virtual for duration
attendanceSchema.virtual('duration').get(function () {
  if (!this.clockIn || !this.clockOut) return 0;
  return (this.clockOut.time - this.clockIn.time) / (1000 * 60 * 60); // hours
});

// Pre-save middleware to calculate hours
attendanceSchema.pre('save', function (next) {
  if (this.clockIn && this.clockOut) {
    // Calculate total hours
    const totalMs = this.clockOut.time - this.clockIn.time;
    this.totalHours = totalMs / (1000 * 60 * 60);
    
    // Calculate break hours
    this.breakHours = this.breaks.reduce((total, breakItem) => {
      if (breakItem.end && breakItem.start) {
        return total + ((breakItem.end.time - breakItem.start.time) / (1000 * 60 * 60));
      }
      return total;
    }, 0);
    
    // Calculate net hours
    this.netHours = this.totalHours - this.breakHours;
    
    // Calculate overtime (assuming 8 hours standard)
    this.overtimeHours = Math.max(0, this.netHours - 8);
  }
  
  next();
});

// Method to add break
// attendanceSchema.methods.addBreak = function (breakData) {
//   this.breaks.push(breakData);
//   this.attendanceStatus = 'on_break';
//   // return this.save();
// };

// Method to add break
attendanceSchema.methods.addBreak = function (breakData) {
  this.breaks.push(breakData);
  this.attendanceStatus = 'on_break';
  // Don't save - let caller handle it
};

// Method to end break
// attendanceSchema.methods.endBreak = function () {
//   const currentBreak = this.breaks[this.breaks.length - 1];
//   if (currentBreak && !currentBreak.end) {
//     currentBreak.end = {
//       time: new Date(),
//       location: breakData.location,
//       address: breakData.address,
//     };
//     currentBreak.duration = (currentBreak.end.time - currentBreak.start.time) / (1000 * 60);
//     this.attendanceStatus = 'clocked_in';
//     // return this.save();
//   }
//   return Promise.reject(new Error('No active break found'));
// };

// Method to end break
attendanceSchema.methods.endBreak = function (location, address) { // Add parameters
  const currentBreak = this.breaks[this.breaks.length - 1];
  if (currentBreak && !currentBreak.end) {
    currentBreak.end = {
      time: new Date(),
      location: location,
      address: address,
    };
    currentBreak.duration = (currentBreak.end.time - currentBreak.start.time) / (1000 * 60);
    this.attendanceStatus = 'clocked_in';
    // Don't save - let caller handle it
  } else {
    throw new Error('No active break found');
  }
};

// Static method to get today's attendance
attendanceSchema.statics.findTodayByEmployee = function (employeeId) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  return this.findOne({
    employeeId,
    date: {
      $gte: today,
      $lt: new Date(today.getTime() + 24 * 60 * 60 * 1000),
    },
  });
};

// Static method to get attendance summary
attendanceSchema.statics.getSummary = async function (employeeId, startDate, endDate) {
  const matchStage = {
    employeeId,
    date: { $gte: new Date(startDate), $lte: new Date(endDate) },
  };

  const result = await this.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: null,
        totalDays: { $sum: 1 },
        presentDays: {
          $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] },
        },
        totalHours: { $sum: '$netHours' },
        averageHours: { $avg: '$netHours' },
        overtimeHours: { $sum: '$overtimeHours' },
        lateDays: {
          $sum: { $cond: ['$isLate', 1, 0] },
        },
        earlyLeaveDays: {
          $sum: { $cond: ['$isEarlyLeave', 1, 0] },
        },
      },
    },
  ]);

  return result[0] || {
    totalDays: 0,
    presentDays: 0,
    totalHours: 0,
    averageHours: 0,
    overtimeHours: 0,
    lateDays: 0,
    earlyLeaveDays: 0,
  };
};

const Attendance = mongoose.model('Attendance', attendanceSchema);

module.exports = Attendance;