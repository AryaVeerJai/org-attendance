const express = require('express');
const cors = require('cors');
const path = require("path");
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const xss = require('xss-clean');
const hpp = require('hpp');
const compression = require('compression');

// Import routes
const authRoutes = require('./routes/auth.routes');
const attendanceRoutes = require('./routes/attendance.routes');
const locationRoutes = require('./routes/location.routes');
const employeeRoutes = require('./routes/employee.routes');
const adminRoutes = require('./routes/admin.routes');
const notificationRoutes = require('./routes/notification.routes');
const setupRoutes = require("./routes/setup.routes");

const leaveRoutes = require('./routes/leave.routes');


// Import middleware
const {errorHandler}  = require('./middleware/error.middleware');

const app = express();

// Trust proxy
app.set('trust proxy', 1);

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      'img-src': ["'self'", 'data:', 'blob:', 'https:'], // logos and map tiles
      'frame-src': ["'self'", 'https:'],                  // Google Maps frames
      'upgrade-insecure-requests': null,                  // local testing is HTTP
    },
  },
  // OpenStreetMap tiles need a referrer
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
}));

// CORS configuration
// const corsOptions = {
//   origin: process.env.FRONTEND_URL || 'http://localhost:19006' || 'http://localhost:5173',
//   credentials: true,
//   optionsSuccessStatus: 200,
// };

const corsOptions = {
  origin: [
    process.env.FRONTEND_URL,
    'http://localhost:19006',
    'http://localhost:5173',
  ].filter(Boolean), // removes undefined
  credentials: true,
  optionsSuccessStatus: 200,
};


app.use(cors(corsOptions));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // Limit each IP to 1000 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
});

app.use('/api', limiter);

// Body parser
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Data sanitization against NoSQL query injection
app.use(mongoSanitize());

// Data sanitization against XSS
app.use(xss());

// Prevent parameter pollution
app.use(hpp());

// Compression
app.use(compression());

// Development logging
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Static files
app.use(
  "/uploads",
  express.static(
    path.resolve(__dirname, "../uploads"),
    {
      dotfiles: "deny",
      index: false,
    }
  )
);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Server is running',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

console.log({
  authRoutes: typeof authRoutes,
  attendanceRoutes: typeof attendanceRoutes,
  locationRoutes: typeof locationRoutes,
  employeeRoutes: typeof employeeRoutes,
  adminRoutes: typeof adminRoutes,
  setupRoutes: typeof setupRoutes,
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/location', locationRoutes);
app.use('/api/employee', employeeRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/leave', leaveRoutes);
app.use('/api/setup', setupRoutes);


// The built website (see Dockerfile)
const webRoot = path.resolve(__dirname, "../public");
app.use(express.static(webRoot));
app.get(/^(?!\/(api|uploads)(\/|$)).*/, (req, res, next) =>
  res.sendFile(path.join(webRoot, "index.html"), (err) => err && next()));

// 404 handler
app.all('*', (req, res, next) => {
  res.status(404).json({
    status: 'error',
    message: `Can't find ${req.originalUrl} on this server!`,
  });
});

// Global error handler
app.use(errorHandler );

module.exports = app;