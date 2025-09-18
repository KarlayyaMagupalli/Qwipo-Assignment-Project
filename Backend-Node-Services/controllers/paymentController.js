const Customer = require('../models/Customer');
const logger = require('../utils/logger');
const Joi = require('joi');

// Validation schema for payment data
const paymentSchema = Joi.object({
  orderId: Joi.string().uuid().optional(),
  paymentId: Joi.string().required(),
  amount: Joi.number().positive().required(),
  paymentMethod: Joi.string().valid('credit_card', 'debit_card', 'upi', 'net_banking', 'wallet', 'cash').required(),
  paymentStatus: Joi.string().valid('completed', 'pending', 'failed', 'refunded').default('completed'),
  transactionReference: Joi.string().optional(),
  paymentGateway: Joi.string().valid('razorpay', 'stripe', 'paytm', 'phonepe', 'gpay', 'paypal', 'cash').required()
});

class PaymentController {
  // Add payment history for a customer
  static async addPaymentHistory(req, res) {
    try {
      const { customerId } = req.params;
      
      console.log('Adding payment for customer:', customerId);
      console.log('Payment data:', req.body);
      
      // Validate customer exists
      const customer = await Customer.findById(customerId);
      if (!customer) {
        return res.status(404).json({
          success: false,
          message: 'Customer not found'
        });
      }

      // Validate payment data
      const { error, value: paymentData } = paymentSchema.validate(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          message: 'Payment validation failed',
          errors: error.details
        });
      }

      // Add payment history - NO JSON PARSING HERE
      const newPayment = await Customer.addPaymentHistory(customerId, paymentData);
      
      logger.info(`Payment history added for customer ${customerId}: ${newPayment.id}`);
      
      res.status(201).json({
        success: true,
        message: 'Payment history added successfully',
        data: newPayment
      });
    } catch (error) {
      logger.error('Add payment history error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }

  // Get payment history for a customer
  static async getPaymentHistory(req, res) {
    try {
      const { customerId } = req.params;
      
      // Validate customer exists
      const customer = await Customer.findById(customerId);
      if (!customer) {
        return res.status(404).json({
          success: false,
          message: 'Customer not found'
        });
      }

      // Extract filters from query parameters
      const filters = {
        paymentMethod: req.query.paymentMethod,
        status: req.query.status,
        fromDate: req.query.fromDate,
        toDate: req.query.toDate,
        limit: parseInt(req.query.limit) || 50
      };

      const paymentHistory = await Customer.getPaymentHistory(customerId, filters);
      
      // Calculate total amount
      const totalAmount = paymentHistory.reduce((sum, payment) => {
        return sum + parseFloat(payment.amount);
      }, 0);

      res.json({
        success: true,
        message: 'Payment history retrieved successfully',
        data: {
          customerId,
          totalPayments: paymentHistory.length,
          totalAmount: totalAmount.toFixed(2),
          payments: paymentHistory
        }
      });
    } catch (error) {
      logger.error('Get payment history error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
}

module.exports = PaymentController;
