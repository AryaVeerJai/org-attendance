const Location = require('../models/Location.model');
const User = require('../models/User.model');
const geolib = require('geolib');
const socketService = require('../services/socket.service');

// @desc    Update location
// @route   POST /api/location/update
// @access  Private
exports.updateLocation = async (req, res) => {
  console.log('Update location request body:', req.body);
  try {
    const {
      latitude,
      longitude,
      accuracy,
      speed,
      heading,
      altitude,
      batteryLevel,
      isBackground = false,
      isMock = false,
      provider = 'gps',
      address,
      sessionId,
    } = req.body;

    // Validate required fields
    if (!latitude || !longitude) {
      return res.status(400).json({
        status: 'error',
        message: 'Location coordinates are required.',
      });
    }

    // Validate coordinates
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid location coordinates.',
      });
    }

    // Check location accuracy
    // if (accuracy > 1000) { // 1km accuracy is too low
    //   return res.status(400).json({
    //     status: 'error',
    //     message: 'Location accuracy is too low.',
    //   });
    // }

    // Create location document
    const location = await Location.create({
      employee: req.user.id,
      employeeId: req.user.employeeId,
      location: {
        type: 'Point',
        coordinates: [longitude, latitude],
      },
      accuracy,
      speed,
      heading,
      altitude,
      batteryLevel,
      isBackground,
      isMock,
      provider,
      address: address ? {
        formattedAddress: address.formatted || address,
        street: address.street,
        city: address.city,
        state: address.state,
        country: address.country,
        postalCode: address.postalCode,
      } : undefined,
      deviceInfo: {
        deviceId: req.deviceId,
        deviceName: req.headers['x-device-name'],
        deviceType: req.headers['x-device-type'],
        osVersion: req.headers['x-os-version'],
        appVersion: req.headers['x-app-version'],
      },
      sessionId,
    });

    // Check location restrictions
    await checkLocationRestrictions(req.user, location);

    // Emit socket event for real-time tracking
    socketService.emitLocationUpdate({
      employeeId: req.user.employeeId,
      location: location.location.coordinates,
      accuracy: location.accuracy,
      speed: location.speed,
      heading: location.heading,
      batteryLevel: location.batteryLevel,
      timestamp: location.createdAt,
      address: location.address,
      employeeName: req.user.name,
      department: req.user.department,
    });

    // Update user's last active time
    await User.findByIdAndUpdate(req.user.id, {
      lastActive: new Date(),
    });

    res.status(200).json({
      status: 'success',
      message: 'Location updated successfully.',
      data: {
        location,
      },
    });

  } catch (error) {
    console.error('Update location error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error updating location',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Get live locations (Admin/Manager)
// @route   GET /api/location/live
// @access  Private/Admin/Manager
exports.getLiveLocations = async (req, res) => {
  try {
    const { department, limit = 100 } = req.query;
    const userRole = req.user.role;

    // Build employee query based on role
    let employeeQuery = { status: 'active' };
    
    if (userRole === 'manager') {
      employeeQuery.department = req.user.department;
    }
    
    if (department && ['admin', 'super_admin'].includes(userRole)) {
      employeeQuery.department = department;
    }

    // Get employee IDs
    const employees = await User.find(employeeQuery)
      .select('employeeId name department position')
      .lean();

    const employeeIds = employees.map(emp => emp.employeeId);

    if (employeeIds.length === 0) {
      return res.status(200).json({
        status: 'success',
        data: {
          locations: [],
          employees,
        },
      });
    }

    // Get latest locations
    const locations = await Location.getLiveLocations(employeeIds);

    // Create employee map for quick lookup
    const employeeMap = {};
    employees.forEach(emp => {
      employeeMap[emp.employeeId] = {
        ...emp,
        location: null,
        lastSeen: null,
        isOnline: false,
      };
    });

    // Process locations
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    
    locations.forEach(loc => {
      if (employeeMap[loc.employeeId]) {
        employeeMap[loc.employeeId].location = loc;
        employeeMap[loc.employeeId].lastSeen = loc.createdAt;
        employeeMap[loc.employeeId].isOnline = loc.createdAt > fiveMinutesAgo;
      }
    });

    // Convert to array
    const liveData = Object.values(employeeMap).map(emp => ({
      ...emp,
      location: emp.location ? {
        coordinates: emp.location.location.coordinates,
        accuracy: emp.location.accuracy,
        speed: emp.location.speed,
        heading: emp.location.heading,
        batteryLevel: emp.location.batteryLevel,
        timestamp: emp.location.createdAt,
        address: emp.location.address,
      } : null,
    }));

    res.status(200).json({
      status: 'success',
      data: {
        locations: liveData,
        timestamp: new Date().toISOString(),
        totalEmployees: employees.length,
        onlineEmployees: liveData.filter(emp => emp.isOnline).length,
        offlineEmployees: liveData.filter(emp => !emp.isOnline).length,
      },
    });

  } catch (error) {
    console.error('Get live locations error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error fetching live locations',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Get location history
// @route   GET /api/location/history
// @access  Private
exports.getLocationHistory = async (req, res) => {
  try {
    const { 
      employeeId,
      startDate, 
      endDate, 
      limit = 1000,
      page = 1 
    } = req.query;

    const userRole = req.user.role;
    let queryEmployeeId = employeeId;

    // Permission check
    if (employeeId && employeeId !== req.user.employeeId) {
      if (userRole === 'employee') {
        return res.status(403).json({
          status: 'error',
          message: 'You can only view your own location history.',
        });
      }
      
      // For managers/admins, check if employee is in their department
      if (userRole === 'manager') {
        const employee = await User.findOne({ employeeId });
        if (!employee || employee.department !== req.user.department) {
          return res.status(403).json({
            status: 'error',
            message: 'You can only view location history of employees in your department.',
          });
        }
      }
    } else {
      queryEmployeeId = req.user.employeeId;
    }

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Build query
    const query = { employeeId: queryEmployeeId };
    
    if (startDate && endDate) {
      query.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate),
      };
    } else if (startDate) {
      query.createdAt = { $gte: new Date(startDate) };
    } else if (endDate) {
      query.createdAt = { $lte: new Date(endDate) };
    }

    // Execute query
    const [locations, total] = await Promise.all([
      Location.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Location.countDocuments(query),
    ]);

    // Format response
    const formattedLocations = locations.map(loc => ({
      id: loc._id,
      employeeId: loc.employeeId,
      latitude: loc.location.coordinates[1],
      longitude: loc.location.coordinates[0],
      accuracy: loc.accuracy,
      speed: loc.speed,
      heading: loc.heading,
      altitude: loc.altitude,
      batteryLevel: loc.batteryLevel,
      isBackground: loc.isBackground,
      provider: loc.provider,
      address: loc.address,
      timestamp: loc.createdAt,
    }));

    res.status(200).json({
      status: 'success',
      data: {
        locations: formattedLocations,
        pagination: {
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });

  } catch (error) {
    console.error('Get location history error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error fetching location history',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Get employee's current location
// @route   GET /api/location/current/:employeeId?
// @access  Private
exports.getCurrentLocation = async (req, res) => {
  try {
    const { employeeId } = req.params;
    const userRole = req.user.role;
    let queryEmployeeId = employeeId;

    // Permission check
    if (employeeId && employeeId !== req.user.employeeId) {
      if (userRole === 'employee') {
        return res.status(403).json({
          status: 'error',
          message: 'You can only view your own location.',
        });
      }
      
      // For managers/admins, check if employee is in their department
      if (userRole === 'manager') {
        const employee = await User.findOne({ employeeId });
        if (!employee || employee.department !== req.user.department) {
          return res.status(403).json({
            status: 'error',
            message: 'You can only view location of employees in your department.',
          });
        }
      }
    } else {
      queryEmployeeId = req.user.employeeId;
    }

    // Get latest location
    const location = await Location.getLatestLocation(queryEmployeeId);

    if (!location) {
      return res.status(404).json({
        status: 'error',
        message: 'No location data found.',
      });
    }

    // Format response
    const response = {
      employeeId: location.employeeId,
      latitude: location.location.coordinates[1],
      longitude: location.location.coordinates[0],
      accuracy: location.accuracy,
      speed: location.speed,
      heading: location.heading,
      batteryLevel: location.batteryLevel,
      isBackground: location.isBackground,
      address: location.address,
      timestamp: location.createdAt,
      isOnline: isLocationRecent(location.createdAt),
    };

    res.status(200).json({
      status: 'success',
      data: response,
    });

  } catch (error) {
    console.error('Get current location error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error fetching current location',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Get location statistics
// @route   GET /api/location/stats
// @access  Private/Admin/Manager
exports.getLocationStats = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const userRole = req.user.role;

    // Build query based on role
    let employeeQuery = { status: 'active' };
    if (userRole === 'manager') {
      employeeQuery.department = req.user.department;
    }

    // Get employees
    const employees = await User.find(employeeQuery)
      .select('employeeId name department')
      .lean();

    const employeeIds = employees.map(emp => emp.employeeId);

    if (employeeIds.length === 0) {
      return res.status(200).json({
        status: 'success',
        data: {
          totalEmployees: 0,
          onlineEmployees: 0,
          offlineEmployees: 0,
          departments: [],
        },
      });
    }

    // Build location query
    const locationQuery = { employeeId: { $in: employeeIds } };
    
    if (startDate && endDate) {
      locationQuery.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate),
      };
    }

    // Get latest locations for each employee
    const latestLocations = await Location.aggregate([
      { $match: locationQuery },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: '$employeeId',
          latestLocation: { $first: '$$ROOT' },
        },
      },
    ]);

    // Calculate statistics
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    let onlineCount = 0;
    let offlineCount = 0;
    
    const locationMap = {};
    latestLocations.forEach(loc => {
      locationMap[loc._id] = loc.latestLocation;
      if (loc.latestLocation.createdAt > fiveMinutesAgo) {
        onlineCount++;
      } else {
        offlineCount++;
      }
    });

    // Group by department
    const departmentStats = {};
    employees.forEach(emp => {
      const location = locationMap[emp.employeeId];
      const isOnline = location ? location.createdAt > fiveMinutesAgo : false;
      
      if (!departmentStats[emp.department]) {
        departmentStats[emp.department] = {
          total: 0,
          online: 0,
          offline: 0,
        };
      }
      
      departmentStats[emp.department].total++;
      if (isOnline) {
        departmentStats[emp.department].online++;
      } else {
        departmentStats[emp.department].offline++;
      }
    });

    res.status(200).json({
      status: 'success',
      data: {
        totalEmployees: employees.length,
        onlineEmployees: onlineCount,
        offlineEmployees: offlineCount,
        onlinePercentage: (onlineCount / employees.length) * 100,
        departments: Object.entries(departmentStats).map(([dept, stats]) => ({
          department: dept,
          ...stats,
        })),
      },
    });

  } catch (error) {
    console.error('Get location stats error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error fetching location statistics',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Sync offline locations
// @route   POST /api/location/sync
// @access  Private
exports.syncLocations = async (req, res) => {
  try {
    const { locations } = req.body;

    if (!Array.isArray(locations)) {
      return res.status(400).json({
        status: 'error',
        message: 'locations must be an array.',
      });
    }

    const results = [];
    const errors = [];

    for (const loc of locations) {
      try {
        // Validate location data
        if (!loc.latitude || !loc.longitude || !loc.timestamp) {
          errors.push({
            location: loc,
            error: 'Missing required fields',
          });
          continue;
        }

        // Check if location already exists (based on timestamp and coordinates)
        const existing = await Location.findOne({
          employeeId: req.user.employeeId,
          createdAt: new Date(loc.timestamp),
          'location.coordinates': [loc.longitude, loc.latitude],
        });

        if (existing) {
          results.push({
            location: existing,
            status: 'already_exists',
          });
          continue;
        }

        // Create new location record
        const location = await Location.create({
          employee: req.user.id,
          employeeId: req.user.employeeId,
          location: {
            type: 'Point',
            coordinates: [loc.longitude, loc.latitude],
          },
          accuracy: loc.accuracy,
          speed: loc.speed,
          heading: loc.heading,
          altitude: loc.altitude,
          batteryLevel: loc.batteryLevel,
          isBackground: loc.isBackground || false,
          isMock: loc.isMock || false,
          provider: loc.provider || 'gps',
          address: loc.address,
          deviceInfo: loc.deviceInfo,
          sessionId: loc.sessionId,
          synced: true,
        });

        results.push({
          location,
          status: 'created',
        });

      } catch (error) {
        errors.push({
          location: loc,
          error: error.message,
        });
      }
    }

    res.status(200).json({
      status: 'success',
      message: 'Location sync completed.',
      data: {
        synced: results.length,
        failed: errors.length,
        results,
        errors,
      },
    });

  } catch (error) {
    console.error('Sync locations error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error syncing locations',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// Helper function to check if location is recent (within 5 minutes)
const isLocationRecent = (timestamp) => {
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
  return new Date(timestamp) > fiveMinutesAgo;
};

// Helper function to check location restrictions
const checkLocationRestrictions = async (user, location) => {
  try {
    if (!user.locationRestriction?.enabled || !user.locationRestriction.allowedLocations) {
      return;
    }

    const currentLocation = {
      latitude: location.location.coordinates[1],
      longitude: location.location.coordinates[0],
    };

    let isInAllowedArea = false;

    for (const allowedLocation of user.locationRestriction.allowedLocations) {
      const distance = geolib.getDistance(
        currentLocation,
        { latitude: allowedLocation.latitude, longitude: allowedLocation.longitude }
      );

      if (distance <= allowedLocation.radius) {
        isInAllowedArea = true;
        break;
      }
    }

    if (!isInAllowedArea) {
      // Send notification to managers/admin
      // You can implement notification logic here
      console.log(`Employee ${user.employeeId} is outside allowed area`);
    }

  } catch (error) {
    console.error('Check location restrictions error:', error);
  }
};