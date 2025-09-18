const { Pool } = require('pg');
const logger = require('../utils/logger');

const pool = new Pool({
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '', // No password for insecure mode
  host: process.env.DB_HOST || 'LAPTOP-9GR1HVE7',
  port: process.env.DB_PORT || 26257,
  database: process.env.DB_NAME || 'defaultdb',
  ssl: false, // Since your CockroachDB is running in insecure mode
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Test connection with better error handling
async function testConnection() {
  try {
    const client = await pool.connect();
    const result = await client.query('SELECT version()');
    logger.info('Connected to CockroachDB successfully');
    logger.info(`Database version: ${result.rows[0].version}`);
    client.release();
    return true;
  } catch (err) {
    logger.error('Database connection error:', err.message);
    logger.error('Connection details:', {
      host: process.env.DB_HOST || 'LAPTOP-9GR1HVE7',
      port: process.env.DB_PORT || 26257,
      database: process.env.DB_NAME || 'defaultdb',
      user: process.env.DB_USER || 'root'
    });
    return false;
  }
}

// Initialize connection
testConnection();

// Handle pool errors
pool.on('error', (err) => {
  logger.error('Unexpected error on idle client', err);
});

module.exports = pool;
