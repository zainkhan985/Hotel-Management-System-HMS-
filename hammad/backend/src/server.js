import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { testConnection, getDbStatus } from './config/db.js';
import { errorHandler } from './middleware/errorHandler.js';
import { processOverdueStays } from './services/overdueCheckoutService.js';
import { APP_TIMEZONE, getLocalDateString } from './utils/dateTime.js';

// Import route modules
import authRoutes from './routes/authRoutes.js';
import staffRoutes from './routes/staffRoutes.js';
import guestRoutes from './routes/guestRoutes.js';
import roomRoutes from './routes/roomRoutes.js';
import reservationRoutes from './routes/reservationRoutes.js';
import stayRoutes from './routes/stayRoutes.js';
import serviceRoutes from './routes/serviceRoutes.js';
import invoiceRoutes from './routes/invoiceRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import housekeepingRoutes from './routes/housekeepingRoutes.js';
import feedbackRoutes from './routes/feedbackRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import integrityRoutes from './routes/integrityRoutes.js';
import publicRoutes from './routes/publicRoutes.js';

dotenv.config();

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: '*',
  credentials: true
}));
app.use(express.json());

// Request logger for development
app.use((req, res, next) => {
  if (process.env.NODE_ENV !== 'test') {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  }
  next();
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/guests', guestRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/stays', stayRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/housekeeping', housekeepingRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/system', integrityRoutes);
app.use('/api/public', publicRoutes);

// Health check endpoint
app.get('/api/health', async (req, res) => {
  const dbStatus = getDbStatus();
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    hotel_today: getLocalDateString(0),
    timezone: APP_TIMEZONE,
    service: 'Hotel Management System API',
    database: dbStatus
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, error: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Centralized error handler
app.use(errorHandler);

// Start server
app.listen(PORT, async () => {
  console.log(`====================================================`);
  console.log(`  Hotel Management System - Backend API Server`);
  console.log(`  Running on: http://localhost:${PORT}`);
  console.log(`  Mode: ${process.env.NODE_ENV || 'development'}`);
  console.log(`====================================================`);

  // Test MySQL connection
  const connTest = await testConnection();
  if (connTest.connected) {
    console.log(`✓ Connected to MySQL database '${connTest.database}' (version: ${connTest.version})`);
  } else {
    console.log(`! Note: MySQL connection not established: ${connTest.error}`);
    console.log(`  Running with resilient seed store. To connect to MySQL:`);
    console.log(`  Set DB_PASSWORD in backend/.env, then run: npm run db:init`);
  }

  // Run overdue checkout & penalty sweep on startup and every 60 seconds
  const runSweep = async () => {
    try {
      const result = await processOverdueStays();
      if (result.finedCount > 0 || result.autoCheckedOutCount > 0) {
        console.log(
          `[OverdueSweep] Applied ${result.finedCount} fine(s), auto-checked out ${result.autoCheckedOutCount} stay(s)`
        );
      }
    } catch (err) {
      console.error('[OverdueSweep] Error:', err.message);
    }
  };
  runSweep();
  setInterval(runSweep, 60 * 1000);
});

export default app;
