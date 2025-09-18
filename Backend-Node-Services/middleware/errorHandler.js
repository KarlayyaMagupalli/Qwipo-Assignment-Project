const logger = require('../utils/logger');

const errorHandler = (error, req, res, next) => {
  logger.error('Unhandled error:', error);

  // CockroachDB specific error handling
  if (error.code === '23505') { // Unique violation
    return res.status(409).json({
      success: false,
      message: 'Duplicate entry found',
      field: error.constraint
    });
  }

  if (error.code === '23503') { // Foreign key violation
    return res.status(400).json({
      success: false,
      message: 'Referenced record does not exist'
    });
  }

  if (error.code === '42P01') { // Table does not exist
    return res.status(500).json({
      success: false,
      message: 'Database configuration error'
    });
  }

  // Default error response
  res.status(error.status || 500).json({
    success: false,
    message: error.message || 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? error.stack : undefined
  });
};

module.exports = errorHandler;
