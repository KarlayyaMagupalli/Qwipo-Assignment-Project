const express = require('express');
const CustomerController = require('../controllers/customerController');
const OrderController = require('../controllers/orderController');
const PaymentController = require('../controllers/paymentController');
const rateLimit = require('express-rate-limit');

const router = express.Router();

// Rate limiting
const createAccountLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // limit each IP to 5 requests per windowMs
  message: {
    success: false,
    message: 'Too many account creation attempts, please try again later'
  }
});

// Customer CRUD operations
router.post('/customers', createAccountLimiter, CustomerController.createCustomer);
router.get('/customers/:id', CustomerController.getCustomer);
router.put('/customers/:id', CustomerController.updateCustomer);
router.delete('/customers/:id', CustomerController.deleteCustomer);

// NEW: Order History Routes
router.post('/customers/:customerId/orders', OrderController.addOrderHistory);
router.get('/customers/:customerId/orders', OrderController.getOrderHistory);

// NEW: Payment History Routes
router.post('/customers/:customerId/payments', PaymentController.addPaymentHistory);
router.get('/customers/:customerId/payments', PaymentController.getPaymentHistory);


// Customer listing and search
router.get('/customers', CustomerController.getCustomers);
router.post('/customers/clear-filters', CustomerController.clearFilters);

// Address management
router.get('/customers/:id/addresses', CustomerController.getAddressInfo);

module.exports = router;
