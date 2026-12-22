const socketIO = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User.model');
const constants = require('../config/constants');
const { isBlocked } = require('../tenant/tenant');

let io;

const initialize = (server) => {
  io = socketIO(server, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:19006',
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  // Socket authentication middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      
      if (!token) {
        return next(new Error('Authentication error: Token not provided'));
      }

      // Verify token
      const decoded = await jwt.verify(token, constants.JWT_SECRET);
      
      // Get user
      const user = await User.findById(decoded.id);
      if (!user || await isBlocked(user._id)) {
        return next(new Error('Authentication error: User not found'));
      }

      // Attach user to socket
      socket.user = {
        id: user._id,
        employeeId: user.employeeId,
        name: user.name,
        department: user.department,
        role: user.role,
      };

      next();
    } catch (error) {
      console.error('Socket authentication error:', error);
      next(new Error('Authentication error'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`Socket connected: ${socket.user.employeeId} (${socket.user.name})`);

    // Join user-specific room
    socket.join(`user:${socket.user.employeeId}`);
    
    // Join department room for managers/admin
    if (['manager', 'admin', 'super_admin'].includes(socket.user.role)) {
      socket.join(`department:${socket.user.department}`);
      
      // Join admin room for admins
      if (['admin', 'super_admin'].includes(socket.user.role)) {
        socket.join('admin');
      }
    }

    // Join global room for announcements
    socket.join('announcements');

    // Handle location updates
    socket.on('location:update', (data) => {
      // Broadcast to admin and department rooms
      if (['manager', 'admin', 'super_admin'].includes(socket.user.role)) {
        socket.to(`department:${socket.user.department}`).emit('location:updated', {
          ...data,
          employeeId: socket.user.employeeId,
          employeeName: socket.user.name,
          department: socket.user.department,
          timestamp: new Date().toISOString(),
        });
      }
    });

    // Handle attendance updates
    socket.on('attendance:update', (data) => {
      // Broadcast to admin and department rooms
      if (['manager', 'admin', 'super_admin'].includes(socket.user.role)) {
        socket.to(`department:${socket.user.department}`).emit('attendance:updated', {
          ...data,
          employeeId: socket.user.employeeId,
          employeeName: socket.user.name,
          department: socket.user.department,
          timestamp: new Date().toISOString(),
        });
      }
    });

    // Handle real-time location tracking request
    socket.on('location:track', (data) => {
      const { employeeId } = data;
      
      // Only admins/managers can track employees
      if (!['manager', 'admin', 'super_admin'].includes(socket.user.role)) {
        return;
      }

      // Check if tracking is allowed for this employee
      // You can implement permission checks here
      
      // Join the employee's location tracking room
      socket.join(`tracking:${employeeId}`);
    });

    // Handle disconnect
    socket.on('disconnect', () => {
      console.log(`Socket disconnected: ${socket.user.employeeId}`);
      
      // Emit user offline status
      if (['manager', 'admin', 'super_admin'].includes(socket.user.role)) {
        socket.to(`department:${socket.user.department}`).emit('user:offline', {
          employeeId: socket.user.employeeId,
          timestamp: new Date().toISOString(),
        });
      }
    });

    // Handle errors
    socket.on('error', (error) => {
      console.error('Socket error:', error);
    });
  });

  console.log('Socket.io server initialized');
};

// Emit location update to relevant rooms
const emitLocationUpdate = (data) => {
  if (!io) return;

  // Emit to admin room
  io.to('admin').emit('location:live', data);

  // Emit to department room
  io.to(`department:${data.department}`).emit('location:live', data);

  // Emit to tracking room for this employee
  io.to(`tracking:${data.employeeId}`).emit('location:tracking', data);
};

// Emit attendance update to relevant rooms
const emitAttendanceUpdate = (attendance) => {
  if (!io) return;

  const data = {
    employeeId: attendance.employeeId,
    type: attendance.attendanceStatus,
    clockInTime: attendance.clockIn?.time,
    clockOutTime: attendance.clockOut?.time,
    timestamp: new Date().toISOString(),
  };

  // Emit to admin room
  io.to('admin').emit('attendance:updated', data);

  // Get department from user
  User.findOne({ employeeId: attendance.employeeId })
    .then(user => {
      if (user) {
        // Emit to department room
        io.to(`department:${user.department}`).emit('attendance:updated', {
          ...data,
          employeeName: user.name,
          department: user.department,
        });
      }
    })
    .catch(error => {
      console.error('Error emitting attendance update:', error);
    });
};

// Send notification to specific user
const sendNotification = (employeeId, event, data) => {
  if (!io) return;

  io.to(`user:${employeeId}`).emit(event, data);
};

// Broadcast announcement to all users
const broadcastAnnouncement = (data) => {
  if (!io) return;

  io.to('announcements').emit('announcement', {
    ...data,
    timestamp: new Date().toISOString(),
  });
};

// Get connected users count
const getConnectedUsers = () => {
  if (!io) return 0;
  
  return io.engine.clientsCount;
};

module.exports = {
  initialize,
  emitLocationUpdate,
  emitAttendanceUpdate,
  sendNotification,
  broadcastAnnouncement,
  getConnectedUsers,
  io: () => io,
};