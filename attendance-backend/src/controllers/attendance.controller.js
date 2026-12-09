const Attendance = require('../models/Attendance.model');
const Location = require('../models/Location.model');
const User = require('../models/User.model');
// const moment = require('moment');
const { sendNotification } = require('../services/notification.service');
const socketService = require('../services/socket.service');
const geolib = require('geolib');
const moment = require('moment-timezone');
const IST = 'Asia/Kolkata';
const { getApprovedAbsence, labelFor } = require('./leave.controller');

// @desc    Mark attendance (clock in/out)
// @route   POST /api/attendance/mark
// @access  Private
exports.markAttendance = async (req, res) => {
  console.log('Mark attendance request body:', req.body);
  try {
    const { type, latitude, longitude, address, accuracy, batteryLevel, notes } = req.body;
    const userId = req.user.id;
    const employeeId = req.user.employeeId;
    // const today = moment().startOf('day').toDate();
    const today = moment().tz(IST).startOf('day').toDate();

    // Validate required fields
    if (!type || !['clock_in', 'clock_out', 'break_start', 'break_end'].includes(type)) {
      console.log('Invalid attendance type:', type);
      return res.status(400).json({
        status: 'error',
        message: 'Invalid attendance type.',
      });
    }

    if (!latitude || !longitude) {
      console.log('Missing location coordinates:', { latitude, longitude });
      return res.status(400).json({
        status: 'error',
        message: 'Location coordinates are required.',
      });
    }

    // Find today's attendance record
    let attendance = await Attendance.findOne({
      employee: userId,
      date: today,
    });

    // Handle clock in
    if (type === 'clock_in') {
      // Block clock in on an approved full-day leave / C/O day.
      // 200 + status 'error' mirrors the "already clocked in" response below,
      // so the web app shows this message instead of its generic network error.
      const absence = await getApprovedAbsence(userId, today);
      if (absence) {
        return res.status(200).json({
          status: 'error',
          code: 'on_leave',
          message: `You are on approved ${labelFor(absence)} today.`,
        });
      }

      // Check if already clocked in today
      if (attendance && attendance.clockIn) {
        console.log('Already clocked in today');
        // return res.status(400).json({
        return res.status(200).json({
          status: 'error',
          data: attendance,
          message: 'Already clocked in today.',
        });
      }

      // Create new attendance record if doesn't exist
      if (!attendance) {
        console.log('Creating new attendance record for clock in');
        attendance = new Attendance({
          employee: userId,
          employeeId,
          date: today,
          attendanceStatus: 'clocked_in',
        });
      }

      // Set clock in details
      console.log('Setting clock in details', longitude, latitude);
      attendance.clockIn = {
        time: new Date(),
        location: {
          type: 'Point',
          coordinates: [longitude, latitude],
        },
        address,
        accuracy,
        batteryLevel,
        deviceInfo: {
          deviceId: req.deviceId,
          deviceName: req.headers['x-device-name'],
          deviceType: req.headers['x-device-type'],
          osVersion: req.headers['x-os-version'],
        },
      };

      // Check if late
      // const shiftStart = moment(req.user.shiftTimings.start, 'HH:mm')
      // console.log(shiftStart)
      // const clockInTime = moment(attendance.clockIn.time).tz(IST);
      // console.log(clockInTime)
      
      // if (clockInTime.isAfter(shiftStart)) {
      //   const lateMinutes = clockInTime.diff(shiftStart, 'minutes');
      //   attendance.isLate = true;
      //   attendance.lateMinutes = lateMinutes;
      // }

      const [shiftHour, shiftMinute] = req.user.shiftTimings.start
        .split(':')
        .map(Number);

      const shiftStart = moment
        .tz(IST)
        .startOf('day')
        .hour(shiftHour)
        .minute(shiftMinute)
        .second(0);

      const clockInTime = moment(attendance.clockIn.time).tz(IST);

      if (clockInTime.isAfter(shiftStart)) {
        attendance.isLate = true;
        attendance.lateMinutes = clockInTime.diff(shiftStart, 'minutes');
      } else {
        attendance.isLate = false;
        attendance.lateMinutes = 0;
      }



      attendance.attendanceStatus = 'clocked_in';
      attendance.status = 'present';

    } 
    // Handle clock out
    else if (type === 'clock_out') {
      console.log('Processing clock out');
      if (!attendance || !attendance.clockIn) {
        return res.status(400).json({
          status: 'error',
          message: 'You need to clock in first.',
        });
      }

      // // Check if already clocked out
      // if (attendance?.clockOut) {
      //   console.log('Attendance clockOut data:', attendance);
      //   console.log(attendance?.clockOut);
      //   console.log('Already clocked out today 111');
      //   return res.status(400).json({
      //     status: 'error',
      //     message: 'Already clocked out today.',
      //   });
      // }

      // Set clock out details
      attendance.clockOut = {
        time: new Date(),
        location: {
          type: 'Point',
          coordinates: [longitude, latitude],
        },
        address,
        accuracy,
        batteryLevel,
        deviceInfo: {
          deviceId: req.deviceId,
          deviceName: req.headers['x-device-name'],
          deviceType: req.headers['x-device-type'],
          osVersion: req.headers['x-os-version'],
        },
      };

      // Check if early leave
      // const shiftEnd = moment(req.user.shiftTimings.end, 'HH:mm');
      // const clockOutTime = moment(attendance.clockOut.time);
      
      // if (clockOutTime.isBefore(shiftEnd)) {
      //   const earlyMinutes = shiftEnd.diff(clockOutTime, 'minutes');
      //   attendance.isEarlyLeave = true;
      //   attendance.earlyLeaveMinutes = earlyMinutes;
      // }

      const [endHour, endMinute] = req.user.shiftTimings.end
        .split(':')
        .map(Number);

      const shiftEnd = moment
        .tz(IST)
        .startOf('day')
        .hour(endHour)
        .minute(endMinute)
        .second(0);

      const clockOutTime = moment(attendance.clockOut.time).tz(IST);

      if (clockOutTime.isBefore(shiftEnd)) {
        attendance.isEarlyLeave = true;
        attendance.earlyLeaveMinutes = shiftEnd.diff(clockOutTime, 'minutes');
      } else {
        attendance.isEarlyLeave = false;
        attendance.earlyLeaveMinutes = 0;
      }



      attendance.attendanceStatus = 'clocked_out';

      // Calculate total hours
      const totalMs = attendance.clockOut.time - attendance.clockIn.time;
      attendance.totalHours = totalMs / (1000 * 60 * 60);

      // Calculate break hours if any
      attendance.breakHours = attendance.breaks.reduce((total, breakItem) => {
        if (breakItem.end && breakItem.start) {
          return total + ((breakItem.end.time - breakItem.start.time) / (1000 * 60 * 60));
        }
        return total;
      }, 0);

      attendance.netHours = attendance.totalHours - attendance.breakHours;
      
      // Calculate overtime
      attendance.overtimeHours = Math.max(0, attendance.netHours - 8);

    } 
    // Handle break start
    else if (type === 'break_start') {
      if (!attendance || !attendance.clockIn) {
        return res.status(400).json({
          status: 'error',
          message: 'You need to be clocked in to start a break.',
        });
      }

      if (attendance.clockOut) {
        return res.status(400).json({
          status: 'error',
          message: 'Cannot start break after clocking out.',
        });
      }

      // Add break
      attendance.breaks.push({
        start: {
          time: new Date(),
          location: {
            type: 'Point',
            coordinates: [longitude, latitude],
          },
          address,
        },
      });

      attendance.attendanceStatus = 'on_break';

    } 
    // Handle break end
    else if (type === 'break_end') {
      if (!attendance || attendance.breaks.length === 0) {
        return res.status(400).json({
          status: 'error',
          message: 'No active break found.',
        });
      }

      const currentBreak = attendance.breaks[attendance.breaks.length - 1];
      if (currentBreak.end) {
        return res.status(400).json({
          status: 'error',
          message: 'Break already ended.',
        });
      }

      currentBreak.end = {
        time: new Date(),
        location: {
          type: 'Point',
          coordinates: [longitude, latitude],
        },
        address,
      };

      // Calculate break duration in minutes
      currentBreak.duration = (currentBreak.end.time - currentBreak.start.time) / (1000 * 60);
      attendance.attendanceStatus = 'clocked_in';
    }

    // Add notes if provided
    if (notes) {
      attendance.notes = notes;
    }

    // Save attendance
    await attendance.save();

    // Emit socket event for real-time updates
    socketService.emitAttendanceUpdate(attendance);

    // Send notification to managers/admin
    if (type === 'clock_in' || type === 'clock_out') {
      await sendAttendanceNotification(req.user, attendance, type);
    }

    res.status(200).json({
      status: 'success',
      message: `Attendance ${type.replace('_', ' ')} recorded successfully.`,
      data: {
        attendance,
      },
    });

  } catch (error) {
    console.error('Mark attendance error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error marking attendance',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Get current attendance status
// @route   GET /api/attendance/current-status
// @access  Private
exports.getCurrentStatus = async (req, res) => {
  console.log('Fetching current attendance status for user:', req.user.id);
  try {
    const userId = req.user.id;
    // const today = moment().startOf('day').toDate();
    const today = moment().tz(IST).startOf('day').toDate();
    console.log('Today date:', today);

    // Approved full-day leave / C/O for today (null if none)
    const absence = await getApprovedAbsence(userId, today);
    const leaveInfo = {
      isOnLeave: Boolean(absence),
      leaveType: absence ? labelFor(absence) : null,
    };

    // Find today's attendance
    const attendance = await Attendance.findOne({
      employee: userId,
      date: today,
    });

    if (!attendance) {
      return res.status(200).json({
        status: 'success',
        data: {
          isClockedIn: false,
          currentRecord: null,
          ...leaveInfo,
          todaySummary: {
            date: today,
            status: 'not_clocked_in',
          },
        },
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        isClockedIn: attendance.attendanceStatus !== 'clocked_out',
        currentRecord: attendance,
        ...leaveInfo,
        todaySummary: {
          date: attendance.date,
          status: attendance.status,
          clockInTime: attendance.clockIn?.time,
          clockOutTime: attendance.clockOut?.time,
          totalHours: attendance.totalHours,
          netHours: attendance.netHours,
          breakHours: attendance.breakHours,
          isLate: attendance.isLate,
          lateMinutes: attendance.lateMinutes,
          isEarlyLeave: attendance.isEarlyLeave,
          earlyLeaveMinutes: attendance.earlyLeaveMinutes,
          overtimeHours: attendance.overtimeHours,
        },
      },
    });

  } catch (error) {
    console.error('Get current status error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error fetching current status',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Get attendance history
// @route   GET /api/attendance/history
// @access  Private
exports.getHistory = async (req, res) => {
  try {
    const userId = req.user.id;
    const { 
      startDate, 
      endDate, 
      page = 1, 
      limit = 20,
      status,
      sortBy = 'date',
      sortOrder = 'desc' 
    } = req.query;

    // Build query
    const query = { employee: userId };
    
    if (startDate && endDate) {
      query.date = {
        $gte: new Date(startDate),
        $lte: new Date(endDate),
      };
    } else if (startDate) {
      query.date = { $gte: new Date(startDate) };
    } else if (endDate) {
      query.date = { $lte: new Date(endDate) };
    }

    if (status) {
      query.status = status;
    }

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Execute query
    const [attendance, total] = await Promise.all([
      Attendance.find(query)
        .sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Attendance.countDocuments(query),
    ]);

    // Calculate summary
    const summary = await Attendance.aggregate([
      { $match: query },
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

    res.status(200).json({
      status: 'success',
      data: {
        attendance,
        pagination: {
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          pages: Math.ceil(total / parseInt(limit)),
        },
        summary: summary[0] || {
          totalDays: 0,
          presentDays: 0,
          totalHours: 0,
          averageHours: 0,
          overtimeHours: 0,
          lateDays: 0,
          earlyLeaveDays: 0,
        },
      },
    });

  } catch (error) {
    console.error('Get history error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error fetching attendance history',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Get today's summary for all employees (Admin/Manager)
// @route   GET /api/attendance/today-summary
// @access  Private/Admin/Manager
exports.getTodaySummary = async (req, res) => {
  try {
    // const today = moment().startOf('day').toDate();
    const today = moment().tz(IST).startOf('day').toDate();
    const userRole = req.user.role;

    // Build query based on user role
    let query = {};
    if (userRole === 'manager') {
      // Managers can only see their department
      query.department = req.user.department;
    }

    // Get all active employees
    const employees = await User.find({
      ...query,
      status: 'active',
      role: { $ne: 'super_admin' },
    }).select('employeeId name department position email');

    // Get today's attendance for these employees
    const attendance = await Attendance.find({
      employeeId: { $in: employees.map(e => e.employeeId) },
      date: today,
    });

    // Create employee map for quick lookup
    const employeeMap = {};
    employees.forEach(emp => {
      employeeMap[emp.employeeId] = {
        ...emp.toObject(),
        attendance: null,
      };
    });

    // Map attendance to employees
    attendance.forEach(att => {
      if (employeeMap[att.employeeId]) {
        employeeMap[att.employeeId].attendance = att;
      }
    });

    // Calculate statistics
    const totalEmployees = employees.length;
    const clockedInCount = attendance.filter(a => a.attendanceStatus === 'clocked_in').length;
    const clockedOutCount = attendance.filter(a => a.attendanceStatus === 'clocked_out').length;
    const notClockedInCount = totalEmployees - clockedInCount - clockedOutCount;

    res.status(200).json({
      status: 'success',
      data: {
        date: today,
        statistics: {
          totalEmployees,
          clockedIn: clockedInCount,
          clockedOut: clockedOutCount,
          notClockedIn: notClockedInCount,
          clockInRate: totalEmployees > 0 ? (clockedInCount / totalEmployees) * 100 : 0,
        },
        employees: Object.values(employeeMap),
      },
    });

  } catch (error) {
    console.error('Get today summary error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error fetching today summary',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Get attendance by ID
// @route   GET /api/attendance/:id
// @access  Private
// exports.getAttendanceById = async (req, res) => {
//   // console.log('Fetching attendance by ID:', req.params.id, 'for user:', req.user.id)
//   try {
//     // const attendance = await Attendance.findById(req.params.id);
//     const attendance = await Attendance.find({
//       employee: req.params.id
//     });
//     // console.log('Attendance record:', attendance);

//     if (!attendance) {
//       return res.status(404).json({
//         status: 'error',
//         message: 'Attendance record not found.',
//       });
//     }

//     // Check if user has permission to view this record
//     if (attendance.employee !== req.user.id && req.user.role === 'employee') {
//       return res.status(403).json({
//         status: 'error',
//         message: 'You do not have permission to view this record.',
//       });
//     }

//     res.status(200).json({
//       status: 'success',
//       data: {
//         attendance,
//       },
//     });

//   } catch (error) {
//     console.error('Get attendance by ID error:', error);
//     res.status(500).json({
//       status: 'error',
//       message: 'Error fetching attendance record',
//       error: process.env.NODE_ENV === 'development' ? error.message : undefined,
//     });
//   }
// };

exports.getAttendanceByEmployee = async (req, res) => {
  try {
    const employeeId = req.params.id;

    // Employees can only view their own attendance
    if (req.user.role === 'employee' && req.user.id !== employeeId) {
      return res.status(403).json({
        status: 'error',
        message: 'You do not have permission to view this attendance',
      });
    }

    const attendance = await Attendance.find({
      employee: employeeId,
    }).sort({ date: -1 });

    if (!attendance.length) {
      return res.status(404).json({
        status: 'error',
        message: 'No attendance records found',
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        attendance,
      },
    });

  } catch (error) {
    console.error('Get attendance by employee error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error fetching attendance records',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};


// @desc    Update attendance (Admin only)
// @route   PATCH /api/attendance/:id
// @access  Private/Admin
exports.updateAttendance = async (req, res) => {
  try {
    const { clockInTime, clockInAddress, clockOutTime, status, notes } = req.body;

    const attendance = await Attendance.findById(req.params.id);

    if (!attendance) {
      return res.status(404).json({
        status: 'error',
        message: 'Attendance record not found.',
      });
    }

    // Update fields
    if (clockInTime) attendance.clockIn.time = new Date(clockInTime);
    if (clockInAddress) attendance.clockIn.address = clockInAddress;
    if (clockOutTime) attendance.clockOut.time = new Date(clockOutTime);
    if (status) attendance.status = status;
    if (notes !== undefined) attendance.notes = notes;

    await attendance.save();

    res.status(200).json({
      status: 'success',
      message: 'Attendance updated successfully.',
      data: {
        attendance,
      },
    });

  } catch (error) {
    console.error('Update attendance error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error updating attendance',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Sync offline attendance
// @route   POST /api/attendance/sync
// @access  Private
exports.syncAttendance = async (req, res) => {
  try {
    const { attendanceRecords } = req.body;

    if (!Array.isArray(attendanceRecords)) {
      return res.status(400).json({
        status: 'error',
        message: 'attendanceRecords must be an array.',
      });
    }

    const results = [];
    const errors = [];

    for (const record of attendanceRecords) {
      try {
        // Validate record
        if (!record.type || !record.timestamp) {
          errors.push({
            record,
            error: 'Missing required fields',
          });
          continue;
        }

        // Process each attendance record
        // const date = moment(record.timestamp).startOf('day').toDate();
        const date = moment(record.timestamp)
          .tz(IST)
          .startOf('day')
          .toDate();
        
        let attendance = await Attendance.findOne({
          employee: req.user.id,
          date,
        });

        if (!attendance) {
          attendance = new Attendance({
            employee: req.user.id,
            employeeId: req.user.employeeId,
            date,
          });
        }

        // Update based on type
        if (record.type === 'clock_in') {
          if (!attendance.clockIn) {
            attendance.clockIn = {
              time: new Date(record.timestamp),
              location: {
                type: 'Point',
                coordinates: [record.longitude, record.latitude],
              },
              address: record.address,
              accuracy: record.accuracy,
              batteryLevel: record.batteryLevel,
              isBackground: record.isBackground || false,
              deviceInfo: record.deviceInfo,
            };
            attendance.attendanceStatus = 'clocked_in';
            attendance.status = 'present';
            attendance.synced = true;
          }
        } else if (record.type === 'clock_out') {
          if (!attendance.clockOut && attendance.clockIn) {
            attendance.clockOut = {
              time: new Date(record.timestamp),
              location: {
                type: 'Point',
                coordinates: [record.longitude, record.latitude],
              },
              address: record.address,
              accuracy: record.accuracy,
              batteryLevel: record.batteryLevel,
              isBackground: record.isBackground || false,
              deviceInfo: record.deviceInfo,
            };
            attendance.attendanceStatus = 'clocked_out';
            attendance.synced = true;
          }
        }

        await attendance.save();
        results.push(attendance);

      } catch (error) {
        errors.push({
          record,
          error: error.message,
        });
      }
    }

    res.status(200).json({
      status: 'success',
      message: 'Attendance sync completed.',
      data: {
        synced: results.length,
        failed: errors.length,
        results,
        errors,
      },
    });

  } catch (error) {
    console.error('Sync attendance error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error syncing attendance',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// Helper function to send attendance notifications
const sendAttendanceNotification = async (user, attendance, type) => {
  try {
    // Find managers and admins to notify
    const managers = await User.find({
      $or: [
        { role: 'manager', department: user.department },
        { role: { $in: ['admin', 'super_admin'] } },
      ],
      'settings.notifications.attendanceUpdates': true,
    });

    const message = type === 'clock_in' 
      ? `${user.name} has clocked in at ${moment(attendance.clockIn.time).format('hh:mm A')}`
      : `${user.name} has clocked out at ${moment(attendance.clockOut.time).format('hh:mm A')}`;

    // Send push notifications
    for (const manager of managers) {
      if (manager.devices && manager.devices.length > 0) {
        await sendNotification({
          userId: manager._id,
          title: 'Attendance Update',
          body: message,
          type: 'attendance_update',
          data: {
            employeeId: user.employeeId,
            employeeName: user.name,
            attendanceId: attendance._id,
            type,
            timestamp: new Date().toISOString(),
          },
        });
      }
    }

    // Send email notifications
    // You can implement email sending here if needed

  } catch (error) {
    console.error('Send attendance notification error:', error);
  }
};