const mongoose = require('mongoose');

const locationSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Employee is required'],
    },
    employeeId: {
      type: String,
      required: [true, 'Employee ID is required'],
      index: true,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
        required: true,
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: [true, 'Coordinates are required'],
      },
    },
    accuracy: {
      type: Number,
      min: 0,
    },
    speed: {
      type: Number,
      min: 0,
    },
    heading: {
      type: Number,
      min: 0,
      max: 360,
    },
    altitude: {
      type: Number,
    },
    altitudeAccuracy: {
      type: Number,
      min: 0,
    },
    address: {
      street: String,
      city: String,
      state: String,
      country: String,
      postalCode: String,
      formattedAddress: String,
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
    deviceInfo: {
      deviceId: String,
      deviceName: String,
      deviceType: String,
      osVersion: String,
      appVersion: String,
    },
    isBackground: {
      type: Boolean,
      default: false,
    },
    isMock: {
      type: Boolean,
      default: false,
    },
    provider: {
      type: String,
      enum: ['gps', 'network', 'fused', 'passive'],
      default: 'gps',
    },
    geofenceId: String,
    geofenceAction: {
      type: String,
      enum: ['enter', 'exit', 'dwell'],
    },
    sessionId: {
      type: String,
      index: true,
    },
    metadata: mongoose.Schema.Types.Mixed,
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes
locationSchema.index({ employeeId: 1, createdAt: -1 });
locationSchema.index({ location: '2dsphere' });
locationSchema.index({ createdAt: 1 });
locationSchema.index({ sessionId: 1 });
locationSchema.index({ employeeId: 1, sessionId: 1 });

// Virtual for formatted timestamp
locationSchema.virtual('timestamp').get(function () {
  return this.createdAt;
});

// Virtual for latitude
locationSchema.virtual('latitude').get(function () {
  return this.location.coordinates[1];
});

// Virtual for longitude
locationSchema.virtual('longitude').get(function () {
  return this.location.coordinates[0];
});

// Pre-save middleware to validate location
locationSchema.pre('save', function (next) {
  // Validate coordinates
  if (this.location.coordinates) {
    const [longitude, latitude] = this.location.coordinates;
    
    if (latitude < -90 || latitude > 90) {
      return next(new Error('Invalid latitude value'));
    }
    
    if (longitude < -180 || longitude > 180) {
      return next(new Error('Invalid longitude value'));
    }
  }
  
  next();
});

// Static method to get latest location
locationSchema.statics.getLatestLocation = function (employeeId) {
  return this.findOne({ employeeId })
    .sort({ createdAt: -1 })
    .limit(1);
};

// Static method to get location history
locationSchema.statics.getHistory = function (employeeId, startDate, endDate, limit = 1000) {
  const query = { employeeId };
  
  if (startDate) {
    query.createdAt = { $gte: new Date(startDate) };
  }
  
  if (endDate) {
    query.createdAt = { ...query.createdAt, $lte: new Date(endDate) };
  }
  
  return this.find(query)
    .sort({ createdAt: -1 })
    .limit(limit);
};

// Static method to get live locations
locationSchema.statics.getLiveLocations = function (employeeIds) {
  const pipeline = [
    {
      $match: {
        employeeId: { $in: employeeIds },
        createdAt: {
          $gte: new Date(Date.now() - 5 * 60 * 1000), // Last 5 minutes
        },
      },
    },
    {
      $sort: { createdAt: -1 },
    },
    {
      $group: {
        _id: '$employeeId',
        latestLocation: { $first: '$$ROOT' },
      },
    },
    {
      $replaceRoot: { newRoot: '$latestLocation' },
    },
    {
      $lookup: {
        from: 'users',
        localField: 'employeeId',
        foreignField: 'employeeId',
        as: 'employee',
      },
    },
    {
      $unwind: '$employee',
    },
    {
      $project: {
        employeeId: 1,
        location: 1,
        accuracy: 1,
        speed: 1,
        heading: 1,
        batteryLevel: 1,
        isBackground: 1,
        createdAt: 1,
        address: 1,
        'employee.name': 1,
        'employee.department': 1,
        'employee.position': 1,
        'employee.status': 1,
      },
    },
  ];

  return this.aggregate(pipeline);
};

// Static method to clean old locations
locationSchema.statics.cleanOldLocations = function (days = 30) {
  const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  
  return this.deleteMany({
    createdAt: { $lt: cutoffDate },
  });
};

const Location = mongoose.model('Location', locationSchema);

module.exports = Location;