// Load environment variables
require('dotenv').config();
const http = require('http');
const app = require('./src/app');
const socketService = require('./src/services/socket.service');
const connectDB = require('./src/config/database');


// Connect to MongoDB
connectDB();

// Start the auto clock-out job
require('./src/jobs/Autoclockout.job').start();

// Create HTTP server
const server = http.createServer(app);

// Initialize Socket.io
socketService.initialize(server);

const PORT = process.env.PORT || 5001;

// server.listen(PORT, () => {
//   console.log(`🚀 Server running on port ${PORT}`);
//   console.log(`📡 Environment: ${process.env.NODE_ENV}`);
// });

// server.listen(PORT, '127.0.0.1', () => {
//   console.log(`🚀 Server running at http://localhost:${PORT}`);
//   console.log(`📡 Environment: ${process.env.NODE_ENV || 'development'}`);
// });

app.listen(8082, '0.0.0.0', () => {
  console.log('Server running on all interfaces');
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.log(`❌ Error: ${err.message}`);
  // Close server & exit process
  server.close(() => process.exit(1));
});

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.log(`❌ Uncaught Exception: ${err.message}`);
  process.exit(1);
});