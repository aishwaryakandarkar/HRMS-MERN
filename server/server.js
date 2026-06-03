const express = require('express');
const cors = require('cors');
require('dotenv').config();
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 5000;

// Enable Middlewares
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

app.use(helmet());
app.use(cors());
app.use(express.json());

app.use('/api/auth', rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  message: { error: 'Too many login attempts. Try again later.' }
}));

app.use('/api/', rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 100
}));

// Basic sanity check route
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'College HRMS backend is running smoothly' });
});

// Import Route Handlers
const authRoutes = require('./routes/auth');
const employeeRoutes = require('./routes/employees');
const attendanceRoutes = require('./routes/attendance');
const leaveRoutes = require('./routes/leaves');
const payrollRoutes = require('./routes/payroll');
const dashboardRoutes = require('./routes/dashboard');
const expenseRoutes = require('./routes/expenses');
const holidayRoutes = require('./routes/holidays');
const reportsRoutes = require('./routes/reports');

// Mount Routes
app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/leaves', leaveRoutes);
app.use('/api/payroll/payslip', require('./routes/payslip'));
app.use('/api/payroll', payrollRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/holidays', holidayRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/audit', require('./routes/audit'));
app.use('/api/appraisals', require('./routes/appraisals'));

// Create and start the HTTP server with port conflict handling
const startExpressServer = (port) => {
  const server = app.listen(port, () => {
    console.log(`Server is running on http://localhost:${port}`);
  });

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      const nextPort = parseInt(port, 10) + 1;
      console.warn(`Port ${port} is already in use. Trying port ${nextPort}...`);
      setTimeout(() => startExpressServer(nextPort), 100);
    } else {
      console.error('Server error:', error);
      process.exit(1);
    }
  });
};

const startServer = async () => {
  try {
    await db.query('SELECT NOW()');
    console.log('Successfully connected to PostgreSQL database!');
    startExpressServer(PORT);
  } catch (error) {
    console.error('Failed to connect to the database. Error detail:', error.message);
    console.log('\n======================================================');
    console.log('WARNING: PostgreSQL Connection Failed!');
    console.log('Make sure PostgreSQL is running and credentials in server/.env match.');
    console.log('Starting express server anyway so client routes can be mocked if needed...');
    console.log('======================================================\n');
    startExpressServer(PORT);
  }
};

startServer();
