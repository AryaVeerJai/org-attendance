const User = require('../models/User.model');
const Attendance = require('../models/Attendance.model');
const Location = require('../models/Location.model');
const mongoose = require('mongoose');
const moment = require('moment');
const { Parser } = require('json2csv');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { getNextEmployeeId } = require('../services/employeeId.service');

// @desc    Get dashboard statistics
// @route   GET /api/admin/dashboard/stats
// @access  Private/Admin
exports.getDashboardStats = async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    console.log('Attendance Model:', Attendance);

    // Execute multiple queries in parallel
    const [
      totalEmployees,
      activeEmployees,
      todayAttendance,
      departmentStats,
      recentActivity,
      attendanceTrend,
    ] = await Promise.all([
      // Total employees
      User.countDocuments({ role: { $ne: 'super_admin' } }),

      // Active employees
      User.countDocuments({ 
        role: { $ne: 'super_admin' },
        status: 'active',
      }),

      // Today's attendance
      Attendance.aggregate([
        {
          $match: { date: today },
        },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            clockedIn: {
              $sum: { $cond: [{ $eq: ['$attendanceStatus', 'clocked_in'] }, 1, 0] },
            },
            clockedOut: {
              $sum: { $cond: [{ $eq: ['$attendanceStatus', 'clocked_out'] }, 1, 0] },
            },
            averageHours: { $avg: '$netHours' },
            totalHours: { $sum: '$netHours' },
          },
        },
      ]),

      // Department statistics
      User.aggregate([
        {
          $match: { 
            role: { $ne: 'super_admin' },
            status: 'active',
          },
        },
        {
          $group: {
            _id: '$department',
            count: { $sum: 1 },
          },
        },
        {
          $sort: { count: -1 },
        },
        {
          $limit: 5,
        },
      ]),

      // Recent activity (last 10 location updates)
      Location.aggregate([
        {
          $sort: { createdAt: -1 },
        },
        {
          $limit: 10,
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
            employeeName: '$employee.name',
            department: '$employee.department',
            location: 1,
            accuracy: 1,
            createdAt: 1,
          },
        },
      ]),

      // Attendance trend (last 7 days)
      Attendance.aggregate([
        {
          $match: {
            date: { $gte: thirtyDaysAgo },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$date' },
            },
            totalEmployees: { $sum: 1 },
            presentEmployees: {
              $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] },
            },
            averageHours: { $avg: '$netHours' },
            totalHours: { $sum: '$netHours' },
          },
        },
        {
          $sort: { '_id': 1 },
        },
        {
          $limit: 7,
        },
      ]),
    ]);

    // Format response
    const stats = {
      employees: {
        total: totalEmployees,
        active: activeEmployees,
        inactive: totalEmployees - activeEmployees,
      },
      attendance: {
        today: {
          total: todayAttendance[0]?.total || 0,
          clockedIn: todayAttendance[0]?.clockedIn || 0,
          clockedOut: todayAttendance[0]?.clockedOut || 0,
          averageHours: todayAttendance[0]?.averageHours || 0,
          totalHours: todayAttendance[0]?.totalHours || 0,
          clockInRate: totalEmployees > 0 ? ((todayAttendance[0]?.clockedIn || 0) / totalEmployees) * 100 : 0,
        },
      },
      departments: departmentStats.map(dept => ({
        name: dept._id,
        count: dept.count,
        percentage: (dept.count / activeEmployees) * 100,
      })),
      recentActivity,
      attendanceTrend: attendanceTrend.map(day => ({
        date: day._id,
        attendanceRate: (day.presentEmployees / day.totalEmployees) * 100,
        averageHours: day.averageHours,
        totalHours: day.totalHours,
      })),
      timestamp: new Date().toISOString(),
    };

    res.status(200).json({
      status: 'success',
      data: stats,
    });
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error fetching dashboard statistics',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Search employees
// @route   GET /api/admin/employees/search
// @access  Private/Admin
exports.searchEmployees = async (req, res) => {
  try {
    const { query, field = 'all', limit = 20 } = req.query;

    if (!query) {
      return res.status(400).json({
        status: 'error',
        message: 'Search query is required',
      });
    }

    let searchQuery = { role: { $ne: 'super_admin' } };

    switch (field) {
      case 'name':
        searchQuery.name = { $regex: query, $options: 'i' };
        break;
      case 'email':
        searchQuery.email = { $regex: query, $options: 'i' };
        break;
      case 'employeeId':
        searchQuery.employeeId = { $regex: query, $options: 'i' };
        break;
      case 'department':
        searchQuery.department = { $regex: query, $options: 'i' };
        break;
      case 'position':
        searchQuery.position = { $regex: query, $options: 'i' };
        break;
      case 'all':
      default:
        searchQuery.$or = [
          { name: { $regex: query, $options: 'i' } },
          { email: { $regex: query, $options: 'i' } },
          { employeeId: { $regex: query, $options: 'i' } },
          { department: { $regex: query, $options: 'i' } },
          { position: { $regex: query, $options: 'i' } },
        ];
        break;
    }

    const employees = await User.find(searchQuery)
      .select('-password -__v -devices')
      .limit(parseInt(limit))
      .lean();

    res.status(200).json({
      status: 'success',
      data: {
        employees,
        count: employees.length,
      },
    });
  } catch (error) {
    console.error('Search employees error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error searching employees',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Import employees from CSV/JSON
// @route   POST /api/admin/employees/import
// @access  Private/Admin
exports.importEmployees = async (req, res) => {
  try {
    const { employees: employeeData } = req.body;

    if (!Array.isArray(employeeData)) {
      return res.status(400).json({
        status: 'error',
        message: 'Employees data must be an array',
      });
    }

    const results = {
      success: [],
      failed: [],
    };

    for (const emp of employeeData) {
      try {
        // Employee ID is generated automatically.
        if (
          !emp.email ||
          !emp.name ||
          !emp.department ||
          !emp.position
        ) {
          throw new Error('Missing required fields');
        }

        // Check duplicate email.
        const existing = await User.findOne({
          email: emp.email,
        });

        if (existing) {
          throw new Error(`Employee already exists: ${emp.email}`);
        }

        // Generate the next employee ID.
        const employeeId = await getNextEmployeeId();

        // Create employee.
        const newEmployee = await User.create({
          employeeId,
          email: emp.email,
          password: emp.password || 'Default@123',
          name: emp.name,
          phone: emp.phone,
          department: emp.department,
          position: emp.position,
          // imported accounts cannot make themselves admins
          role: emp.role === 'manager' ? 'manager' : 'employee',
          status: emp.status || 'active',
          shiftTimings: emp.shiftTimings || {
            start: '09:30',
            end: '18:00',
          },
          workingDays: emp.workingDays || [1, 2, 3, 4, 5],
        });

        results.success.push({
          employeeId: newEmployee.employeeId,
          name: newEmployee.name,
          email: newEmployee.email,
        });

      } catch (error) {
        results.failed.push({
          employee: emp,
          error: error.message,
        });
      }
    }

    return res.status(200).json({
      status: 'success',
      message: 'Employee import completed',
      data: {
        total: employeeData.length,
        imported: results.success.length,
        failed: results.failed.length,
        results,
      },
    });

  } catch (error) {
    console.error('Import employees error:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Error importing employees',
      error:
        process.env.NODE_ENV === 'development'
          ? error.message
          : undefined,
    });
  }
};

// @desc    Export employees to CSV
// @route   GET /api/admin/employees/export
// @access  Private/Admin
exports.exportEmployees = async (req, res) => {
  try {
    const { format = 'csv', department, status } = req.query;

    // Build query
    const query = { role: { $ne: 'super_admin' } };
    if (department) query.department = department;
    if (status) query.status = status;

    const employees = await User.find(query)
      .select('-password -__v -devices')
      .lean();

    if (format === 'csv') {
      const fields = [
        'employeeId',
        'name',
        'email',
        'phone',
        'department',
        'position',
        'role',
        'status',
        'shiftTimings.start',
        'shiftTimings.end',
        'workingDays',
        'createdAt',
      ];

      const json2csv = new Parser({ fields });
      const csv = json2csv.parse(employees);

      res.header('Content-Type', 'text/csv');
      res.attachment('employees.csv');
      return res.send(csv);
    } else {
      // JSON format
      res.status(200).json({
        status: 'success',
        data: employees,
      });
    }
  } catch (error) {
    console.error('Export employees error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error exporting employees',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Get attendance report
// @route   GET /api/admin/reports/attendance
// @access  Private/Admin
// exports.getAttendanceReport = async (req, res) => {
//   try {
//     const { 
//       startDate, 
//       endDate, 
//       department,
//       employeeId,
//       format = 'json',
//     } = req.query;

//     // Default to last 30 days if no dates provided
//     const defaultStartDate = new Date();
//     defaultStartDate.setDate(defaultStartDate.getDate() - 30);

//     const queryStartDate = startDate ? new Date(startDate) : defaultStartDate;
//     const queryEndDate = endDate ? new Date(endDate) : new Date();

//     // Build match stage
//     const matchStage = {
//       date: { $gte: queryStartDate, $lte: queryEndDate },
//     };

//     if (employeeId) {
//       matchStage.employeeId = employeeId;
//     }

//     // If department is specified, we need to join with users
//     let pipeline = [];

//     if (department && !employeeId) {
//       // pipeline = [
//       //   {
//       //     $lookup: {
//       //       from: 'users',
//       //       localField: 'employeeId',
//       //       foreignField: 'employeeId',
//       //       as: 'employee',
//       //     },
//       //   },
//       //   {
//       //     $unwind: '$employee',
//       //   },
//       //   {
//       //     $match: {
//       //       'employee.department': department,
//       //       ...matchStage,
//       //     },
//       //   },
//       // ];

//       let pipeline = [
//       {
//         $match: matchStage,
//       },
//       {
//         $lookup: {
//           from: "users",
//           localField: "employeeId",
//           foreignField: "employeeId",
//           as: "employee",
//         },
//       },
//       {
//         $unwind: {
//           path: "$employee",
//           preserveNullAndEmptyArrays: true,
//         },
//       },
//     ];
//     } else {
//       pipeline = [
//         {
//           $match: matchStage,
//         },
//       ];
//     }

//     // Add aggregation stages
//     pipeline.push(
//       {
//         $project: {
//           employeeId: 1,
//           date: 1,
//           clockIn: 1,
//           clockOut: 1,
//           totalHours: 1,
//           netHours: 1,
//           breakHours: 1,
//           isLate: 1,
//           lateMinutes: 1,
//           isEarlyLeave: 1,
//           earlyLeaveMinutes: 1,
//           overtimeHours: 1,
//           status: 1,
//           notes: 1,
//           department: department && !employeeId ? '$employee.department' : null,
//           employeeName: department && !employeeId ? '$employee.name' : null,
//         },
//       },
//       {
//         $sort: { date: -1 },
//       }
//     );

//     const attendanceData = await Attendance.aggregate(pipeline);

//     // Generate summary
//     const summary = {
//       totalRecords: attendanceData.length,
//       totalHours: attendanceData.reduce((sum, record) => sum + (record.netHours || 0), 0),
//       averageHours: attendanceData.length > 0 
//         ? attendanceData.reduce((sum, record) => sum + (record.netHours || 0), 0) / attendanceData.length 
//         : 0,
//       lateCount: attendanceData.filter(record => record.isLate).length,
//       earlyLeaveCount: attendanceData.filter(record => record.isEarlyLeave).length,
//       overtimeHours: attendanceData.reduce((sum, record) => sum + (record.overtimeHours || 0), 0),
//     };

//     if (format === 'csv') {
//       const fields = [
//         'employeeId',
//         'employeeName',
//         'department',
//         'date',
//         'clockIn.time',
//         'clockOut.time',
//         'totalHours',
//         'netHours',
//         'breakHours',
//         'isLate',
//         'lateMinutes',
//         'isEarlyLeave',
//         'earlyLeaveMinutes',
//         'overtimeHours',
//         'status',
//       ];

//       const json2csv = new Parser({ fields });
//       const csv = json2csv.parse(attendanceData);

//       res.header('Content-Type', 'text/csv');
//       res.attachment('attendance_report.csv');
//       return res.send(csv);
//     } else {
//       res.status(200).json({
//         status: 'success',
//         data: {
//           summary,
//           attendance: attendanceData,
//           period: {
//             startDate: queryStartDate,
//             endDate: queryEndDate,
//           },
//         },
//       });
//     }
//   } catch (error) {
//     console.error('Get attendance report error:', error);
//     res.status(500).json({
//       status: 'error',
//       message: 'Error generating attendance report',
//       error: process.env.NODE_ENV === 'development' ? error.message : undefined,
//     });
//   }
// };

exports.getAttendanceReport = async (req, res) => {
  try {
    const {
      startDate,
      endDate,
      department,
      employeeId,
      format = "json",
    } = req.query;

    // Default last 30 days
    const defaultStartDate = new Date();
    defaultStartDate.setDate(defaultStartDate.getDate() - 30);

    const queryStartDate = startDate ? new Date(startDate) : defaultStartDate;
    const queryEndDate = endDate ? new Date(endDate) : new Date();

    // Match condition
    const matchStage = {
      date: { $gte: queryStartDate, $lte: queryEndDate },
    };

    if (employeeId) {
      matchStage.employeeId = employeeId;
    }

    // Aggregation pipeline
    let pipeline = [
      {
        $match: matchStage,
      },

      // Join users collection
      {
        $lookup: {
          from: "users",
          localField: "employeeId",
          foreignField: "employeeId",
          as: "employee",
        },
      },

      {
        $unwind: {
          path: "$employee",
          preserveNullAndEmptyArrays: true,
        },
      },
    ];

    // Department filter if provided
    if (department) {
      pipeline.push({
        $match: {
          "employee.department": department,
        },
      });
    }

    // Projection
    pipeline.push(
      {
        $project: {
          employeeId: 1,
          employeeName: "$employee.name",
          department: "$employee.department",
          date: 1,
          clockIn: 1,
          clockOut: 1,
          totalHours: 1,
          netHours: 1,
          breakHours: 1,
          isLate: 1,
          lateMinutes: 1,
          isEarlyLeave: 1,
          earlyLeaveMinutes: 1,
          overtimeHours: 1,
          status: 1,
          notes: 1,
        },
      },
      {
        $sort: { date: -1 },
      }
    );

    const attendanceData = await Attendance.aggregate(pipeline);

    // Summary calculation
    const summary = {
      totalRecords: attendanceData.length,
      totalHours: attendanceData.reduce(
        (sum, record) => sum + (record.netHours || 0),
        0
      ),
      averageHours:
        attendanceData.length > 0
          ? attendanceData.reduce(
              (sum, record) => sum + (record.netHours || 0),
              0
            ) / attendanceData.length
          : 0,
      lateCount: attendanceData.filter((record) => record.isLate).length,
      earlyLeaveCount: attendanceData.filter(
        (record) => record.isEarlyLeave
      ).length,
      overtimeHours: attendanceData.reduce(
        (sum, record) => sum + (record.overtimeHours || 0),
        0
      ),
    };

    // CSV Export
    if (format === "csv") {
      const { Parser } = require("json2csv");

      const fields = [
        "employeeId",
        "employeeName",
        "department",
        "date",
        "clockIn.time",
        "clockOut.time",
        "totalHours",
        "netHours",
        "breakHours",
        "isLate",
        "lateMinutes",
        "isEarlyLeave",
        "earlyLeaveMinutes",
        "overtimeHours",
        "status",
      ];

      const json2csv = new Parser({ fields });
      const csv = json2csv.parse(attendanceData);

      res.header("Content-Type", "text/csv");
      res.attachment("attendance_report.csv");

      return res.send(csv);
    }

    // JSON response
    res.status(200).json({
      status: "success",
      data: {
        summary,
        attendance: attendanceData,
        period: {
          startDate: queryStartDate,
          endDate: queryEndDate,
        },
      },
    });
  } catch (error) {
    console.error("Get attendance report error:", error);

    res.status(500).json({
      status: "error",
      message: "Error generating attendance report",
      error:
        process.env.NODE_ENV === "development"
          ? error.message
          : undefined,
    });
  }
};

// @desc    Get location report
// @route   GET /api/admin/reports/location
// @access  Private/Admin
exports.getLocationReport = async (req, res) => {
  try {
    const { 
      startDate, 
      endDate, 
      employeeId,
      department,
      limit = 1000,
    } = req.query;

    // Build query
    const query = {};

    if (startDate && endDate) {
      query.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate),
      };
    }

    if (employeeId) {
      query.employeeId = employeeId;
    }

    let pipeline = [];

    if (department && !employeeId) {
      pipeline = [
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
          $match: {
            'employee.department': department,
            ...query,
          },
        },
        {
          $project: {
            employeeId: 1,
            employeeName: '$employee.name',
            department: '$employee.department',
            location: 1,
            accuracy: 1,
            speed: 1,
            heading: 1,
            batteryLevel: 1,
            isBackground: 1,
            address: 1,
            createdAt: 1,
          },
        },
      ];
    } else {
      pipeline = [
        {
          $match: query,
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
            employeeName: '$employee.name',
            department: '$employee.department',
            location: 1,
            accuracy: 1,
            speed: 1,
            heading: 1,
            batteryLevel: 1,
            isBackground: 1,
            address: 1,
            createdAt: 1,
          },
        },
      ];
    }

    pipeline.push(
      {
        $sort: { createdAt: -1 },
      },
      {
        $limit: parseInt(limit),
      }
    );

    const locations = await Location.aggregate(pipeline);

    // Calculate statistics
    const stats = {
      totalLocations: locations.length,
      uniqueEmployees: [...new Set(locations.map(l => l.employeeId))].length,
      backgroundLocations: locations.filter(l => l.isBackground).length,
      foregroundLocations: locations.filter(l => !l.isBackground).length,
      averageAccuracy: locations.length > 0 
        ? locations.reduce((sum, l) => sum + (l.accuracy || 0), 0) / locations.length 
        : 0,
    };

    res.status(200).json({
      status: 'success',
      data: {
        stats,
        locations,
      },
    });
  } catch (error) {
    console.error('Get location report error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error generating location report',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Get productivity report
// @route   GET /api/admin/reports/productivity
// @access  Private/Admin
exports.getProductivityReport = async (req, res) => {
  try {
    const { 
      startDate, 
      endDate, 
      department,
      groupBy = 'employee',
    } = req.query;

    // Default to last 30 days
    const defaultStartDate = new Date();
    defaultStartDate.setDate(defaultStartDate.getDate() - 30);

    const queryStartDate = startDate ? new Date(startDate) : defaultStartDate;
    const queryEndDate = endDate ? new Date(endDate) : new Date();

    const matchStage = {
      date: { $gte: queryStartDate, $lte: queryEndDate },
    };

    let groupStage;
    
    if (groupBy === 'department') {
      groupStage = {
        $group: {
          _id: '$employee.department',
          totalEmployees: { $addToSet: '$employeeId' },
          totalDays: { $sum: 1 },
          totalHours: { $sum: '$netHours' },
          averageHours: { $avg: '$netHours' },
          overtimeHours: { $sum: '$overtimeHours' },
          lateCount: { $sum: { $cond: ['$isLate', 1, 0] } },
          earlyLeaveCount: { $sum: { $cond: ['$isEarlyLeave', 1, 0] } },
          employees: {
            $push: {
              employeeId: '$employeeId',
              employeeName: '$employee.name',
              totalHours: '$netHours',
              daysWorked: 1,
              isLate: '$isLate',
              isEarlyLeave: '$isEarlyLeave',
              overtimeHours: '$overtimeHours',
            },
          },
        },
      };
    } else {
      // Group by employee
      groupStage = {
        $group: {
          _id: '$employeeId',
          employeeName: { $first: '$employee.name' },
          department: { $first: '$employee.department' },
          totalDays: { $sum: 1 },
          totalHours: { $sum: '$netHours' },
          averageHours: { $avg: '$netHours' },
          overtimeHours: { $sum: '$overtimeHours' },
          lateCount: { $sum: { $cond: ['$isLate', 1, 0] } },
          earlyLeaveCount: { $sum: { $cond: ['$isEarlyLeave', 1, 0] } },
          attendanceRate: {
            $avg: { $cond: [{ $eq: ['$status', 'present'] }, 100, 0] },
          },
        },
      };
    }

    const pipeline = [
      {
        $match: matchStage,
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
      department && groupBy === 'employee' 
        ? { $match: { 'employee.department': department } }
        : null,
      groupStage,
      {
        $sort: { totalHours: -1 },
      },
    ].filter(Boolean);

    const productivityData = await Attendance.aggregate(pipeline);

    // Calculate overall statistics
    const overallStats = {
      totalEmployees: [...new Set(productivityData.map(d => d._id))].length,
      totalHours: productivityData.reduce((sum, d) => sum + (d.totalHours || 0), 0),
      averageHours: productivityData.length > 0 
        ? productivityData.reduce((sum, d) => sum + (d.averageHours || 0), 0) / productivityData.length 
        : 0,
      totalOvertime: productivityData.reduce((sum, d) => sum + (d.overtimeHours || 0), 0),
    };

    res.status(200).json({
      status: 'success',
      data: {
        period: {
          startDate: queryStartDate,
          endDate: queryEndDate,
        },
        overallStats,
        productivity: productivityData,
        groupBy,
      },
    });
  } catch (error) {
    console.error('Get productivity report error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error generating productivity report',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Get system settings
// @route   GET /api/admin/settings
// @access  Private/Admin
exports.getSystemSettings = async (req, res) => {
  try {
    // In a real application, you would store settings in a database
    // For now, we'll return default settings
    
    const defaultSettings = {
      attendance: {
        autoClockOutHours: 8,
        maxWorkHours: 16,
        minWorkHours: 1,
        breakDuration: 30, // minutes
        lateThreshold: 15, // minutes
        earlyLeaveThreshold: 15, // minutes
      },
      location: {
        updateInterval: 30000, // milliseconds
        backgroundUpdateInterval: 60000,
        maxAccuracy: 100, // meters
        geofencingEnabled: true,
        geofencingRadius: 100, // meters
      },
      notifications: {
        shiftReminders: true,
        locationAlerts: true,
        attendanceUpdates: true,
        systemAnnouncements: true,
      },
      security: {
        sessionTimeout: 30, // days
        maxLoginAttempts: 5,
        passwordMinLength: 6,
        requireSpecialChars: true,
        requireNumbers: true,
        requireUppercase: true,
      },
      system: {
        maintenanceMode: false,
        allowRegistration: false,
        allowSelfRegistration: false,
        dataRetentionDays: 365,
        backupFrequency: 'daily',
      },
    };

    res.status(200).json({
      status: 'success',
      data: defaultSettings,
    });
  } catch (error) {
    console.error('Get system settings error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error fetching system settings',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Update system settings
// @route   PATCH /api/admin/settings
// @access  Private/Admin
exports.updateSystemSettings = async (req, res) => {
  try {
    const settings = req.body;

    // Validate settings structure
    // You would implement proper validation here

    // In a real application, you would save these to a database
    // For now, we'll just return success

    res.status(200).json({
      status: 'success',
      message: 'System settings updated successfully',
      data: settings,
    });
  } catch (error) {
    console.error('Update system settings error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error updating system settings',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Create admin user
// @route   POST /api/admin/create-admin
// @access  Private/SuperAdmin
exports.createAdmin = async (req, res) => {
  try {
    const {
      email,
      password,
      name,
      department,
      position,
    } = req.body;

    // Check duplicate email.
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(400).json({
        status: 'error',
        message: 'Email already exists',
      });
    }

    // Generate employee ID automatically.
    const employeeId = await getNextEmployeeId();

    // Create admin user.
    const adminUser = await User.create({
      employeeId,
      email,
      password,
      name,
      department,
      position,
      role: 'admin',
      status: 'active',
    });

    return res.status(201).json({
      status: 'success',
      message: 'Admin user created successfully',
      data: {
        user: {
          id: adminUser._id,
          employeeId: adminUser.employeeId,
          name: adminUser.name,
          email: adminUser.email,
          role: adminUser.role,
        },
      },
    });

  } catch (error) {
    console.error('Create admin error:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Error creating admin user',
      error:
        process.env.NODE_ENV === 'development'
          ? error.message
          : undefined,
    });
  }
};

// @desc    Bulk update attendance
// @route   POST /api/admin/attendance/bulk-update
// @access  Private/Admin
exports.bulkUpdateAttendance = async (req, res) => {
  try {
    const { updates } = req.body;

    if (!Array.isArray(updates)) {
      return res.status(400).json({
        status: 'error',
        message: 'Updates must be an array',
      });
    }

    const results = {
      success: [],
      failed: [],
    };

    for (const update of updates) {
      try {
        const { attendanceId, clockInTime, clockOutTime, status, notes } = update;

        if (!attendanceId) {
          throw new Error('Attendance ID is required');
        }

        const attendance = await Attendance.findById(attendanceId);

        if (!attendance) {
          throw new Error(`Attendance record not found: ${attendanceId}`);
        }

        // Update fields
        if (clockInTime) attendance.clockIn.time = new Date(clockInTime);
        if (clockOutTime) attendance.clockOut.time = new Date(clockOutTime);
        if (status) attendance.status = status;
        if (notes !== undefined) attendance.notes = notes;

        await attendance.save();

        results.success.push({
          attendanceId,
          message: 'Updated successfully',
        });
      } catch (error) {
        results.failed.push({
          update,
          error: error.message,
        });
      }
    }

    res.status(200).json({
      status: 'success',
      message: 'Bulk update completed',
      data: {
        total: updates.length,
        success: results.success.length,
        failed: results.failed.length,
        results,
      },
    });
  } catch (error) {
    console.error('Bulk update attendance error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error performing bulk update',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Purge old data
// @route   DELETE /api/admin/purge-old-data
// @access  Private/SuperAdmin
exports.purgeOldData = async (req, res) => {
  try {
    const { days = 365, dataType = 'all' } = req.body;

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);

    let results = {};

    if (dataType === 'locations' || dataType === 'all') {
      const locationResult = await Location.deleteMany({
        createdAt: { $lt: cutoffDate },
      });
      results.locations = locationResult;
    }

    if (dataType === 'attendance' || dataType === 'all') {
      const attendanceResult = await Attendance.deleteMany({
        date: { $lt: cutoffDate },
      });
      results.attendance = attendanceResult;
    }

    res.status(200).json({
      status: 'success',
      message: 'Old data purged successfully',
      data: {
        cutoffDate,
        dataType,
        results,
      },
    });
  } catch (error) {
    console.error('Purge old data error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error purging old data',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};