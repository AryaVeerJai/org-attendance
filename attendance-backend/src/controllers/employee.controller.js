const User = require('../models/User.model');
const Attendance = require('../models/Attendance.model');
const Location = require('../models/Location.model');
const mongoose = require('mongoose');

// @desc    Get employee profile
// @route   GET /api/employee/profile
// @access  Private/Employee
exports.getEmployeeProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .select('-password -__v -devices._id')
      .lean();

    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'Employee not found',
      });
    }

    // Get today's attendance
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todayAttendance = await Attendance.findOne({
      employee: req.user.id,
      date: today,
    }).lean();

    // Get this week's summary
    const weekStart = new Date(today);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1); // Monday

    const weekSummary = await Attendance.aggregate([
      {
        $match: {
          employee: mongoose.Types.ObjectId(req.user.id),
          date: { $gte: weekStart },
        },
      },
      {
        $group: {
          _id: null,
          totalHours: { $sum: '$netHours' },
          averageHours: { $avg: '$netHours' },
          daysWorked: { $sum: 1 },
          overtimeHours: { $sum: '$overtimeHours' },
        },
      },
    ]);

    // Get latest location
    const latestLocation = await Location.findOne({ employee: req.user.id })
      .sort({ createdAt: -1 })
      .select('location accuracy createdAt')
      .lean();

    res.status(200).json({
      status: 'success',
      data: {
        profile: user,
        todayAttendance,
        weekSummary: weekSummary[0] || {
          totalHours: 0,
          averageHours: 0,
          daysWorked: 0,
          overtimeHours: 0,
        },
        latestLocation,
      },
    });
  } catch (error) {
    console.error('Get employee profile error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error fetching employee profile',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Update employee profile
// @route   PATCH /api/employee/update-profile
// @access  Private/Employee
exports.updateEmployeeProfile = async (req, res) => {
  try {
    const { name, phone, settings } = req.body;

    // Only allow certain fields to be updated by employee
    const updateData = {};
    if (name) updateData.name = name;
    if (phone) updateData.phone = phone;
    if (settings) updateData.settings = settings;

    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      updateData,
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
    console.error('Update employee profile error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error updating profile',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Get all employees (for managers/admins)
// @route   GET /api/employee
// @access  Private/Manager/Admin
exports.getAllEmployees = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 100,
      department,
      status,
      role,
      search,
      sortBy = 'name',
      sortOrder = 'asc',
    } = req.query;

    const userRole = req.user.role;

    // Build query
    const query = {};

    // Managers can only see their department
    if (userRole === 'manager') {
      query.department = req.user.department;
    }

    // Admins can filter by department
    if (department && ['admin', 'super_admin'].includes(userRole)) {
      query.department = department;
    }

    // Filter by status
    if (status) {
      query.status = status;
    }

    // Filter by role (admin only)
    if (role && ['admin', 'super_admin'].includes(userRole)) {
      query.role = role;
    } else {
      // Non-admins can't see other admins
      query.role = { $ne: 'super_admin' };
    }

    // Search functionality
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { employeeId: { $regex: search, $options: 'i' } },
        { department: { $regex: search, $options: 'i' } },
        { position: { $regex: search, $options: 'i' } },
      ];
    }

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Execute query
    const [employees, total] = await Promise.all([
      User.find(query)
        .select('-password -__v -devices')
        .sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      User.countDocuments(query),
    ]);

    // Get today's attendance for each employee
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todayAttendance = await Attendance.find({
      employeeId: { $in: employees.map(e => e.employeeId) },
      date: today,
    }).lean();

    // Map attendance to employees
    const attendanceMap = {};
    todayAttendance.forEach(att => {
      attendanceMap[att.employeeId] = att;
    });

    const employeesWithAttendance = employees.map(employee => ({
      ...employee.toObject(),
      todayAttendance: attendanceMap[employee.employeeId] || null,
    }));

    res.status(200).json({
      status: 'success',
      data: {
        employees: employeesWithAttendance,
        pagination: {
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          pages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (error) {
    console.error('Get all employees error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error fetching employees',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Get employee by ID
// @route   GET /api/employee/:id
// @access  Private/Manager/Admin
exports.getEmployeeById = async (req, res) => {
  try {
    const { id } = req.params;
    const userRole = req.user.role;

    let query = { _id: id };

    // Managers can only view employees in their department
    if (userRole === 'manager') {
      query.department = req.user.department;
      query.role = { $ne: 'super_admin' };
    }

    const employee = await User.findOne(query)
      .select('-password -__v')
      .lean();

    if (!employee) {
      return res.status(404).json({
        status: 'error',
        message: 'Employee not found',
      });
    }

    // Get attendance summary for the last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const attendanceSummary = await Attendance.aggregate([
      {
        $match: {
          employeeId: employee.employeeId,
          date: { $gte: thirtyDaysAgo },
        },
      },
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
          lateDays: { $sum: { $cond: ['$isLate', 1, 0] } },
          earlyLeaveDays: { $sum: { $cond: ['$isEarlyLeave', 1, 0] } },
        },
      },
    ]);

    // Get latest location
    const latestLocation = await Location.findOne({ employeeId: employee.employeeId })
      .sort({ createdAt: -1 })
      .select('location accuracy createdAt')
      .lean();

    res.status(200).json({
      status: 'success',
      data: {
        employee,
        summary: attendanceSummary[0] || {
          totalDays: 0,
          presentDays: 0,
          totalHours: 0,
          averageHours: 0,
          overtimeHours: 0,
          lateDays: 0,
          earlyLeaveDays: 0,
        },
        latestLocation,
      },
    });
  } catch (error) {
    console.error('Get employee by ID error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error fetching employee details',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Update employee (Admin/Manager)
// @route   PATCH /api/employee/:id/update
// @access  Private/Manager/Admin
exports.updateEmployee = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    const userRole = req.user.role;

    // Build query based on role
    let query = { _id: id };

    if (userRole === 'manager') {
      // Managers can only update employees in their department
      query.department = req.user.department;
      query.role = { $ne: 'super_admin' };

      // Managers can only update certain fields
      const allowedFields = ['department', 'position', 'shiftTimings', 'workingDays', 'status'];
      const filteredUpdate = {};
      
      allowedFields.forEach(field => {
        if (updateData[field] !== undefined) {
          filteredUpdate[field] = updateData[field];
        }
      });

      updateData = filteredUpdate;
    }

    // Don't allow role changes unless super admin
    if (userRole !== 'super_admin' && updateData.role) {
      delete updateData.role;
    }

    // Don't allow email changes
    if (updateData.email) {
      delete updateData.email;
    }

    // Don't allow employeeId changes
    if (updateData.employeeId) {
      delete updateData.employeeId;
    }

    const updatedEmployee = await User.findOneAndUpdate(
      query,
      updateData,
      {
        new: true,
        runValidators: true,
      }
    ).select('-password -__v');

    if (!updatedEmployee) {
      return res.status(404).json({
        status: 'error',
        message: 'Employee not found or you do not have permission to update',
      });
    }

    res.status(200).json({
      status: 'success',
      message: 'Employee updated successfully',
      data: {
        employee: updatedEmployee,
      },
    });
  } catch (error) {
    console.error('Update employee error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error updating employee',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Update employee status
// @route   PATCH /api/employee/:id/status
// @access  Private/Manager/Admin
exports.updateEmployeeStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const userRole = req.user.role;

    if (!['active', 'inactive', 'suspended'].includes(status)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid status value',
      });
    }

    // Build query based on role
    let query = { _id: id };

    if (userRole === 'manager') {
      // Managers can only update employees in their department
      query.department = req.user.department;
      query.role = { $ne: 'super_admin' };
    }

    const updatedEmployee = await User.findOneAndUpdate(
      query,
      { status },
      {
        new: true,
        runValidators: true,
      }
    ).select('-password -__v');

    if (!updatedEmployee) {
      return res.status(404).json({
        status: 'error',
        message: 'Employee not found or you do not have permission to update status',
      });
    }

    res.status(200).json({
      status: 'success',
      message: `Employee status updated to ${status}`,
      data: {
        employee: updatedEmployee,
      },
    });
  } catch (error) {
    console.error('Update employee status error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error updating employee status',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Delete employee (Admin only)
// @route   DELETE /api/employee/:id
// @access  Private/Admin
exports.deleteEmployee = async (req, res) => {
  try {
    const { id } = req.params;

    // Don't allow self-deletion
    if (id === req.user.id) {
      return res.status(400).json({
        status: 'error',
        message: 'You cannot delete your own account',
      });
    }

    const employee = await User.findByIdAndDelete(id);

    if (!employee) {
      return res.status(404).json({
        status: 'error',
        message: 'Employee not found',
      });
    }

    // You might want to soft delete instead
    // await User.findByIdAndUpdate(id, { active: false });

    res.status(200).json({
      status: 'success',
      message: 'Employee deleted successfully',
    });
  } catch (error) {
    console.error('Delete employee error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error deleting employee',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// @desc    Get department statistics
// @route   GET /api/employee/departments/stats
// @access  Private/Admin
exports.getDepartmentStats = async (req, res) => {
  try {
    // Get department-wise employee count
    const departmentStats = await User.aggregate([
      {
        $match: {
          role: { $ne: 'super_admin' },
          status: 'active',
        },
      },
      {
        $group: {
          _id: '$department',
          totalEmployees: { $sum: 1 },
          managers: {
            $sum: { $cond: [{ $eq: ['$role', 'manager'] }, 1, 0] },
          },
          averageExperience: { $avg: '$experienceYears' }, // if you have this field
        },
      },
      {
        $sort: { totalEmployees: -1 },
      },
    ]);

    // Get today's attendance by department
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todayAttendance = await Attendance.aggregate([
      {
        $match: {
          date: today,
        },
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
        $group: {
          _id: '$employee.department',
          totalEmployees: { $sum: 1 },
          clockedIn: {
            $sum: { $cond: [{ $eq: ['$attendanceStatus', 'clocked_in'] }, 1, 0] },
          },
          clockedOut: {
            $sum: { $cond: [{ $eq: ['$attendanceStatus', 'clocked_out'] }, 1, 0] },
          },
          onBreak: {
            $sum: { $cond: [{ $eq: ['$attendanceStatus', 'on_break'] }, 1, 0] },
          },
          averageHours: { $avg: '$netHours' },
        },
      },
    ]);

    // Combine data
    const combinedStats = departmentStats.map(dept => {
      const todayData = todayAttendance.find(t => t._id === dept._id) || {
        totalEmployees: 0,
        clockedIn: 0,
        clockedOut: 0,
        onBreak: 0,
        averageHours: 0,
      };

      return {
        department: dept._id,
        totalEmployees: dept.totalEmployees,
        managers: dept.managers,
        today: {
          clockedIn: todayData.clockedIn,
          clockedOut: todayData.clockedOut,
          onBreak: todayData.onBreak,
          notClockedIn: dept.totalEmployees - todayData.clockedIn - todayData.clockedOut - todayData.onBreak,
          clockInRate: dept.totalEmployees > 0 ? (todayData.clockedIn / dept.totalEmployees) * 100 : 0,
          averageHours: todayData.averageHours,
        },
      };
    });

    res.status(200).json({
      status: 'success',
      data: {
        departments: combinedStats,
        totalDepartments: combinedStats.length,
        totalEmployees: combinedStats.reduce((sum, dept) => sum + dept.totalEmployees, 0),
        totalManagers: combinedStats.reduce((sum, dept) => sum + dept.managers, 0),
      },
    });
  } catch (error) {
    console.error('Get department stats error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error fetching department statistics',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};