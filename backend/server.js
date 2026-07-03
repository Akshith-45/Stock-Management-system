const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const dotenv = require('dotenv');
const db = require('./config/db');

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// Database Initialization
(async () => {
  console.log('Starting application, establishing database connection...');
  const result = await db.testAndInitConnection();
  if (result.success) {
    console.log('Database initialized successfully.');
  } else {
    console.warn('\n======================================================');
    console.warn('WARNING: Database connection failed at startup.');
    console.warn('The application is running in "Setup Required" mode.');
    console.warn('Use the setup screen in the UI to configure connection credentials.');
    console.warn('======================================================\n');
  }
})();

// Route mounts
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/inventory', require('./routes/inventoryRoutes'));
app.use('/api/customers', require('./routes/customerRoutes'));
app.use('/api/sales', require('./routes/salesRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/reports', require('./routes/reportRoutes'));
app.use('/api/settings', require('./routes/settingsRoutes'));
app.use('/api/dashboard', require('./routes/dashboardRoutes'));
app.use('/api/activity', require('./routes/activityRoutes'));
app.use('/api/database', require('./routes/databaseRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/brands', require('./routes/brandRoutes'));
app.use('/api', require('./routes/paymentRoutes'));
app.use('/api', require('./routes/invoiceRoutes'));

// Root path handler
app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to the Thirumala Marketers Backend API!',
    db_connected: db.getIsConnected()
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled Error:', err.message);
  res.status(500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
