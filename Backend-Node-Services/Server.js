const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const customerRoutes = require('./routes/customerRoutes');
const errorHandler = require('./middleware/errorHandler');
const logger = require('./utils/logger');
const Customer = require('./models/Customer');

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:4200'],
  credentials: true
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path} - ${req.ip}`);
  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Customer CRUD Service is running',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// API routes
app.use('/api', customerRoutes);

// 404 handler (no path parameter needed)
app.use((req, res) => {
  console.log(`404 - Route not found: ${req.method} ${req.path}`);
  res.status(404).json({
    success: false,
    message: 'Endpoint not found',
    path: req.path,
    method: req.method,
    availableRoutes: [
      'GET /health',
      'GET /api/test',
      'POST /api/customers',
      'GET /api/customers/:id',
      'PUT /api/customers/:id',
      'DELETE /api/customers/:id',
      'GET /api/customers'
    ]
  });
});

// Error handling middleware
app.use(errorHandler);

// Initialize database and start server
async function startServer() {
  try {
    // Create tables if they don't exist
    await Customer.createTable();

      // Create new order and payment tables
    await Customer.createOrdersAndPaymentsTables();
    
    logger.info('Database tables initialized');
    
    app.listen(PORT, () => {
      logger.info(`Customer CRUD Service running on port ${PORT}`);
      console.log(`🚀 Server running at http://localhost:${PORT}`);
      console.log(`📊 Health check: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();

module.exports = app;
