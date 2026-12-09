module.exports = {
  // JWT Configuration
  JWT_SECRET: process.env.JWT_SECRET || 'your-secret-key-change-in-production',
  JWT_EXPIRES_IN: '30d',
  JWT_COOKIE_EXPIRES_IN: 30,

  // Password Configuration
  PASSWORD_MIN_LENGTH: 6,
  PASSWORD_RESET_EXPIRES: 3600000, // 1 hour in milliseconds

  // Attendance Configuration
  MAX_WORK_HOURS: 16,
  MIN_WORK_HOURS: 1,
  AUTO_CLOCK_OUT_HOURS: 8,
  BREAK_DURATION_MINUTES: 30,

  // Location Configuration
  MAX_LOCATION_ACCURACY: 100, // meters
  LOCATION_UPDATE_INTERVAL: 30000, // 30 seconds
  GEO_FENCING_RADIUS: 100, // meters for geofencing

  // Pagination
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,

  // File Upload
  MAX_FILE_SIZE: 5 * 1024 * 1024, // 5MB
  ALLOWED_FILE_TYPES: ['image/jpeg', 'image/png', 'image/jpg'],

  // Status Codes
  STATUS_ACTIVE: 'active',
  STATUS_INACTIVE: 'inactive',
  STATUS_PENDING: 'pending',
  STATUS_SUSPENDED: 'suspended',

  // Attendance Status
  ATTENDANCE_CLOCKED_IN: 'clocked_in',
  ATTENDANCE_CLOCKED_OUT: 'clocked_out',
  ATTENDANCE_ON_BREAK: 'on_break',
  ATTENDANCE_OFFLINE: 'offline',

  // Device Types
  DEVICE_TYPE_ANDROID: 'android',
  DEVICE_TYPE_IOS: 'ios',
  DEVICE_TYPE_WEB: 'web',

  // Notification Types
  NOTIFICATION_SHIFT_START: 'shift_start',
  NOTIFICATION_SHIFT_END: 'shift_end',
  NOTIFICATION_LOCATION_ALERT: 'location_alert',
  NOTIFICATION_ATTENDANCE_REMINDER: 'attendance_reminder',
  NOTIFICATION_SYSTEM_ALERT: 'system_alert',

  // Roles
  ROLE_EMPLOYEE: 'employee',
  ROLE_MANAGER: 'manager',
  ROLE_ADMIN: 'admin',
  ROLE_SUPER_ADMIN: 'super_admin',
};