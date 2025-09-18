const pool = require('../config/database');
const logger = require('../utils/logger');

class Customer {
  static async createTable() {
    const query = `
      CREATE TABLE IF NOT EXISTS customers (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        first_name VARCHAR(50) NOT NULL,
        last_name VARCHAR(50) NOT NULL,
        phone_number VARCHAR(15) UNIQUE NOT NULL,
        email VARCHAR(100) UNIQUE,
        account_type VARCHAR(20) DEFAULT 'basic',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        is_active BOOLEAN DEFAULT true
      );
      
      CREATE TABLE IF NOT EXISTS customer_addresses (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
        address_line1 VARCHAR(255) NOT NULL,
        address_line2 VARCHAR(255),
        city VARCHAR(100) NOT NULL,
        state VARCHAR(100) NOT NULL,
        pin_code VARCHAR(10) NOT NULL,
        country VARCHAR(50) DEFAULT 'India',
        address_type VARCHAR(20) DEFAULT 'home',
        is_primary BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `;
    
    try {
      await pool.query(query);
      logger.info('Customer tables created successfully');
    } catch (error) {
      logger.error('Error creating tables:', error);
      throw error;
    }
  }

  static async create(customerData, addressData) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      // Insert customer
      const customerQuery = `
        INSERT INTO customers (first_name, last_name, phone_number, email, account_type)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
      `;
      const customerResult = await client.query(customerQuery, [
        customerData.firstName,
        customerData.lastName,
        customerData.phoneNumber,
        customerData.email,
        customerData.accountType || 'basic'
      ]);

      const customerId = customerResult.rows[0].id;

      // Insert address
      const addressQuery = `
        INSERT INTO customer_addresses 
        (customer_id, address_line1, address_line2, city, state, pin_code, country, address_type, is_primary)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *
      `;
      const addressResult = await client.query(addressQuery, [
        customerId,
        addressData.addressLine1,
        addressData.addressLine2 || null,
        addressData.city,
        addressData.state,
        addressData.pinCode,
        addressData.country || 'India',
        addressData.addressType || 'home',
        true // First address is always primary
      ]);

      await client.query('COMMIT');
      
      return {
        customer: customerResult.rows[0],
        address: addressResult.rows[0]
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  static async findById(customerId) {
    const query = `
      SELECT c.*, 
             json_agg(
               json_build_object(
                 'id', ca.id,
                 'address_line1', ca.address_line1,
                 'address_line2', ca.address_line2,
                 'city', ca.city,
                 'state', ca.state,
                 'pin_code', ca.pin_code,
                 'country', ca.country,
                 'address_type', ca.address_type,
                 'is_primary', ca.is_primary
               )
             ) as addresses
      FROM customers c
      LEFT JOIN customer_addresses ca ON c.id = ca.customer_id
      WHERE c.id = $1 AND c.is_active = true
      GROUP BY c.id
    `;
    
    const result = await pool.query(query, [customerId]);
    return result.rows[0] || null;
  }

  static async findAll(filters = {}, pagination = {}) {
    let query = `
      SELECT c.*, 
             COUNT(*) OVER() as total_count,
             json_agg(
               json_build_object(
                 'city', ca.city,
                 'state', ca.state,
                 'pin_code', ca.pin_code
               )
             ) as addresses
      FROM customers c
      LEFT JOIN customer_addresses ca ON c.id = ca.customer_id
      WHERE c.is_active = true
    `;
    
    const queryParams = [];
    let paramCounter = 1;

    // Add filters
    if (filters.search) {
      query += ` AND (c.first_name ILIKE $${paramCounter} 
                     OR c.last_name ILIKE $${paramCounter}
                     OR c.phone_number ILIKE $${paramCounter}
                     OR c.email ILIKE $${paramCounter}
                     OR ca.city ILIKE $${paramCounter}
                     OR ca.state ILIKE $${paramCounter}
                     OR ca.pin_code ILIKE $${paramCounter})`;
      queryParams.push(`%${filters.search}%`);
      paramCounter++;
    }

    if (filters.city) {
      query += ` AND ca.city ILIKE $${paramCounter}`;
      queryParams.push(`%${filters.city}%`);
      paramCounter++;
    }

    if (filters.state) {
      query += ` AND ca.state ILIKE $${paramCounter}`;
      queryParams.push(`%${filters.state}%`);
      paramCounter++;
    }

    if (filters.pinCode) {
      query += ` AND ca.pin_code = $${paramCounter}`;
      queryParams.push(filters.pinCode);
      paramCounter++;
    }

    query += ` GROUP BY c.id`;

    // Add sorting
    const sortBy = pagination.sortBy || 'created_at';
    const sortOrder = pagination.sortOrder || 'DESC';
    query += ` ORDER BY c.${sortBy} ${sortOrder}`;

    // Add pagination
    const limit = parseInt(pagination.limit) || 10;
    const offset = parseInt(pagination.offset) || 0;
    query += ` LIMIT $${paramCounter} OFFSET $${paramCounter + 1}`;
    queryParams.push(limit, offset);

    const result = await pool.query(query, queryParams);
    return result.rows;
  }

  static async update(customerId, updateData) {
    const fields = [];
    const values = [];
    let paramCounter = 1;

    Object.keys(updateData).forEach(key => {
      if (updateData[key] !== undefined) {
        fields.push(`${key} = $${paramCounter}`);
        values.push(updateData[key]);
        paramCounter++;
      }
    });

    if (fields.length === 0) {
      throw new Error('No fields to update');
    }

    fields.push(`updated_at = CURRENT_TIMESTAMP`);
    
    const query = `
      UPDATE customers 
      SET ${fields.join(', ')}
      WHERE id = $${paramCounter} AND is_active = true
      RETURNING *
    `;
    values.push(customerId);

    const result = await pool.query(query, values);
    return result.rows[0] || null;
  }

  static async delete(customerId) {
    // Check for linked transactions (you can customize this based on your business logic)
    const transactionCheck = `
      SELECT COUNT(*) as transaction_count 
      FROM orders 
      WHERE customer_id = $1
    `;
    
    try {
      const transactionResult = await pool.query(transactionCheck, [customerId]);
      const transactionCount = parseInt(transactionResult.rows[0]?.transaction_count) || 0;
      
      if (transactionCount > 0) {
        return { 
          success: false, 
          message: `Cannot delete customer with ${transactionCount} linked transactions. Please archive instead.` 
        };
      }

      // Soft delete
      const query = `
        UPDATE customers 
        SET is_active = false, updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING *
      `;
      
      const result = await pool.query(query, [customerId]);
      return { 
        success: true, 
        message: 'Customer deleted successfully',
        data: result.rows[0]
      };
    } catch (error) {
      // If orders table doesn't exist, proceed with deletion
      if (error.code === '42P01') {
        const query = `
          UPDATE customers 
          SET is_active = false, updated_at = CURRENT_TIMESTAMP
          WHERE id = $1
          RETURNING *
        `;
        
        const result = await pool.query(query, [customerId]);
        return { 
          success: true, 
          message: 'Customer deleted successfully',
          data: result.rows[0]
        };
      }
      throw error;
    }
  }

  static async checkDuplicates(phoneNumber, email, excludeId = null) {
    let query = `
      SELECT id, phone_number, email 
      FROM customers 
      WHERE (phone_number = $1 OR email = $2) AND is_active = true
    `;
    const params = [phoneNumber, email];

    if (excludeId) {
      query += ` AND id != $3`;
      params.push(excludeId);
    }

    const result = await pool.query(query, params);
    return result.rows;
  }

  static async getAddressCount(customerId) {
    const query = `
      SELECT COUNT(*) as address_count
      FROM customer_addresses
      WHERE customer_id = $1
    `;
    
    const result = await pool.query(query, [customerId]);
    return parseInt(result.rows[0]?.address_count) || 0;
  }

  // Add these methods to your existing Customer class

static async createOrdersAndPaymentsTables() {
  const query = `
    CREATE TABLE IF NOT EXISTS customer_orders (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
      order_number VARCHAR(50) UNIQUE NOT NULL,
      order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      total_amount DECIMAL(10,2) NOT NULL,
      order_status VARCHAR(20) DEFAULT 'pending',
      shipping_address TEXT,
      items JSONB,
      delivery_date TIMESTAMP,
      payment_method VARCHAR(20),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS customer_payments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
      order_id UUID REFERENCES customer_orders(id) ON DELETE SET NULL,
      payment_id VARCHAR(100) UNIQUE NOT NULL,
      payment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      amount DECIMAL(10,2) NOT NULL,
      payment_method VARCHAR(30) NOT NULL,
      payment_status VARCHAR(20) DEFAULT 'completed',
      transaction_reference VARCHAR(100),
      payment_gateway VARCHAR(30),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON customer_orders(customer_id);
    CREATE INDEX IF NOT EXISTS idx_orders_date ON customer_orders(order_date);
    CREATE INDEX IF NOT EXISTS idx_payments_customer_id ON customer_payments(customer_id);
    CREATE INDEX IF NOT EXISTS idx_payments_date ON customer_payments(payment_date);
  `;
  
  try {
    await pool.query(query);
    logger.info('Orders and Payments tables created successfully');
  } catch (error) {
    logger.error('Error creating orders/payments tables:', error);
    throw error;
  }
}

// Order History Methods
static async addOrderHistory(customerId, orderData) {
  const query = `
    INSERT INTO customer_orders 
    (customer_id, order_number, total_amount, order_status, shipping_address, items, delivery_date, payment_method)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING *
  `;
  
  const values = [
    customerId,
    orderData.orderNumber,
    orderData.totalAmount,
    orderData.orderStatus || 'pending',
    orderData.shippingAddress,
    JSON.stringify(orderData.items),
    orderData.deliveryDate || null,
    orderData.paymentMethod
  ];

  const result = await pool.query(query, values);
  return result.rows[0];
}

static async getOrderHistory(customerId, filters = {}) {
  let query = `
    SELECT * FROM customer_orders 
    WHERE customer_id = $1
  `;
  const params = [customerId];
  let paramCounter = 2;

  if (filters.status) {
    query += ` AND order_status = $${paramCounter}`;
    params.push(filters.status);
    paramCounter++;
  }

  if (filters.fromDate) {
    query += ` AND order_date >= $${paramCounter}`;
    params.push(filters.fromDate);
    paramCounter++;
  }

  if (filters.toDate) {
    query += ` AND order_date <= $${paramCounter}`;
    params.push(filters.toDate);
    paramCounter++;
  }

  query += ` ORDER BY order_date DESC`;

  if (filters.limit) {
    query += ` LIMIT $${paramCounter}`;
    params.push(filters.limit);
  }

  const result = await pool.query(query, params);
  return result.rows;
}

// Payment History Methods
static async addPaymentHistory(customerId, paymentData) {
  const query = `
    INSERT INTO customer_payments 
    (customer_id, order_id, payment_id, amount, payment_method, payment_status, transaction_reference, payment_gateway)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING *
  `;
  
  const values = [
    customerId,
    paymentData.orderId || null,
    paymentData.paymentId,
    paymentData.amount,
    paymentData.paymentMethod,
    paymentData.paymentStatus || 'completed',
    paymentData.transactionReference,
    paymentData.paymentGateway
  ];

  const result = await pool.query(query, values);
  return result.rows[0];
}

static async getPaymentHistory(customerId, filters = {}) {
  let query = `
    SELECT p.*, o.order_number 
    FROM customer_payments p
    LEFT JOIN customer_orders o ON p.order_id = o.id
    WHERE p.customer_id = $1
  `;
  const params = [customerId];
  let paramCounter = 2;

  if (filters.paymentMethod) {
    query += ` AND p.payment_method = $${paramCounter}`;
    params.push(filters.paymentMethod);
    paramCounter++;
  }

  if (filters.status) {
    query += ` AND p.payment_status = $${paramCounter}`;
    params.push(filters.status);
    paramCounter++;
  }

  if (filters.fromDate) {
    query += ` AND p.payment_date >= $${paramCounter}`;
    params.push(filters.fromDate);
    paramCounter++;
  }

  if (filters.toDate) {
    query += ` AND p.payment_date <= $${paramCounter}`;
    params.push(filters.toDate);
    paramCounter++;
  }

  query += ` ORDER BY p.payment_date DESC`;

  if (filters.limit) {
    query += ` LIMIT $${paramCounter}`;
    params.push(filters.limit);
  }

  const result = await pool.query(query, params);
  return result.rows;
}

// Update existing findById method to include order and payment history
static async findByIdWithHistory(customerId) {
  const customerQuery = `
    SELECT c.*, 
           json_agg(
             DISTINCT jsonb_build_object(
               'id', ca.id,
               'address_line1', ca.address_line1,
               'address_line2', ca.address_line2,
               'city', ca.city,
               'state', ca.state,
               'pin_code', ca.pin_code,
               'country', ca.country,
               'address_type', ca.address_type,
               'is_primary', ca.is_primary
             )
           ) FILTER (WHERE ca.id IS NOT NULL) as addresses
    FROM customers c
    LEFT JOIN customer_addresses ca ON c.id = ca.customer_id
    WHERE c.id = $1 AND c.is_active = true
    GROUP BY c.id
  `;
  
  const customerResult = await pool.query(customerQuery, [customerId]);
  const customer = customerResult.rows[0];
  
  if (!customer) return null;

  // Get order history
  const orderHistory = await Customer.getOrderHistory(customerId, { limit: 10 });
  
  // Get payment history
  const paymentHistory = await Customer.getPaymentHistory(customerId, { limit: 10 });

  return {
    ...customer,
    orderHistory,
    paymentHistory
  };
}

}

module.exports = Customer;
