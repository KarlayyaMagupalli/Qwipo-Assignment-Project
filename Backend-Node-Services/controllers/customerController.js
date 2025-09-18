const Customer = require("../models/Customer");
const logger = require("../utils/logger");
const Joi = require("joi");

// Validation schemas
const customerSchema = Joi.object({
  firstName: Joi.string().min(2).max(50).required(),
  lastName: Joi.string().min(2).max(50).required(),
  phoneNumber: Joi.string()
    .pattern(/^[0-9]{10,15}$/)
    .required(),
  email: Joi.string().email().optional(),
  accountType: Joi.string()
    .valid("basic", "premium", "enterprise")
    .default("basic"),
});

const addressSchema = Joi.object({
  addressLine1: Joi.string().max(255).required(),
  addressLine2: Joi.string().max(255).optional(),
  city: Joi.string().max(100).required(),
  state: Joi.string().max(100).required(),
  pinCode: Joi.string()
    .pattern(/^[0-9]{5,10}$/)
    .required(),
  country: Joi.string().max(50).default("India"),
  addressType: Joi.string()
    .valid("home", "office", "billing", "shipping")
    .default("home"),
});

class CustomerController {
  // Create new customer
  static async createCustomer(req, res) {
    try {
      // Validate customer data
      const { error: customerError, value: customerData } =
        customerSchema.validate(req.body.customer);
      if (customerError) {
        return res.status(400).json({
          success: false,
          message: "Customer validation failed",
          errors: customerError.details,
        });
      }

      // Validate address data
      const { error: addressError, value: addressData } =
        addressSchema.validate(req.body.address);
      if (addressError) {
        return res.status(400).json({
          success: false,
          message: "Address validation failed",
          errors: addressError.details,
        });
      }

      // Check for duplicates
      const duplicates = await Customer.checkDuplicates(
        customerData.phoneNumber,
        customerData.email
      );
      if (duplicates.length > 0) {
        const duplicateFields = duplicates.map((dup) =>
          dup.phone_number === customerData.phoneNumber
            ? "phone number"
            : "email"
        );
        return res.status(409).json({
          success: false,
          message: `Duplicate ${duplicateFields.join(" and ")} found`,
          duplicates,
        });
      }

      // Check account type availability (simulate business logic)
      const accountTypeAvailability = {
        basic: true,
        premium: true,
        enterprise: false, // Simulate unavailable type
      };

      if (!accountTypeAvailability[customerData.accountType]) {
        return res.status(400).json({
          success: false,
          message: `Account type '${customerData.accountType}' is currently unavailable`,
        });
      }

      // Create customer
      const result = await Customer.create(customerData, addressData);

      logger.info(`New customer created: ${result.customer.id}`);

      res.status(201).json({
        success: true,
        message: "Customer created successfully",
        data: result,
        redirect: `/customers/${result.customer.id}/dashboard`,
      });
    } catch (error) {
      logger.error("Create customer error:", error);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error:
          process.env.NODE_ENV === "development" ? error.message : undefined,
      });
    }
  }

  // Read existing customer data
  static async getCustomer(req, res) {
    try {
      const { id } = req.params;

      const customer = await Customer.findById(id);
      if (!customer) {
        return res.status(404).json({
          success: false,
          message: "Customer not found",
        });
      }

      // Safely get order history
      let orderHistory = [];
      try {
        orderHistory = await Customer.getOrderHistory(id, { limit: 10 });
      } catch (error) {
        console.log("Order history not available:", error.message);
      }

      // Safely get payment history
      let paymentHistory = [];
      try {
        paymentHistory = await Customer.getPaymentHistory(id, { limit: 10 });
      } catch (error) {
        console.log("Payment history not available:", error.message);
      }

      // Organize data into sections
      const organizedData = {
        personalInfo: {
          id: customer.id,
          firstName: customer.first_name,
          lastName: customer.last_name,
          phoneNumber: customer.phone_number,
          email: customer.email,
          accountType: customer.account_type,
          createdAt: customer.created_at,
        },
        addresses: customer.addresses || [],
        hasOnlyOneAddress: (customer.addresses?.length || 0) === 1,
        // Simulate additional data sections

        // NEW: Include order and payment history
        // Safe mapping with null checks
        orderHistory: (orderHistory || []).map((order) => ({
          id: order.id,
          orderNumber: order.order_number,
          orderDate: order.order_date,
          totalAmount: parseFloat(order.total_amount || 0),
          status: order.order_status,
          shippingAddress: order.shipping_address,
          items: order.items ? JSON.parse(order.items) : [],
          deliveryDate: order.delivery_date,
          paymentMethod: order.payment_method,
        })),

        paymentHistory: (paymentHistory || []).map((payment) => ({
          id: payment.id,
          paymentId: payment.payment_id,
          paymentDate: payment.payment_date,
          amount: parseFloat(payment.amount || 0),
          paymentMethod: payment.payment_method,
          status: payment.payment_status,
          transactionReference: payment.transaction_reference,
          paymentGateway: payment.payment_gateway,
          orderNumber: payment.order_number,
        })),
      };

      res.json({
        success: true,
        data: organizedData,
      });
    } catch (error) {
      logger.error("Get customer error:", error);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error:
          process.env.NODE_ENV === "development" ? error.message : undefined,
      });
    }
  }

  // Update customer information
  static async updateCustomer(req, res) {
    try {
      const { id } = req.params;
      const updateData = {};

      // Map frontend fields to database fields
      const fieldMapping = {
        firstName: "first_name",
        lastName: "last_name",
        phoneNumber: "phone_number",
        email: "email",
        accountType: "account_type",
      };

      // Validate and map fields
      Object.keys(req.body).forEach((key) => {
        if (fieldMapping[key] && req.body[key] !== undefined) {
          updateData[fieldMapping[key]] = req.body[key];
        }
      });

      if (Object.keys(updateData).length === 0) {
        return res.status(400).json({
          success: false,
          message: "No valid fields to update",
        });
      }

      // Check for duplicates (excluding current customer)
      if (updateData.phone_number || updateData.email) {
        const duplicates = await Customer.checkDuplicates(
          updateData.phone_number || "",
          updateData.email || "",
          id
        );

        if (duplicates.length > 0) {
          return res.status(409).json({
            success: false,
            message: "Duplicate phone number or email found",
          });
        }
      }

      const updatedCustomer = await Customer.update(id, updateData);

      if (!updatedCustomer) {
        return res.status(404).json({
          success: false,
          message: "Customer not found",
        });
      }

      logger.info(`Customer updated: ${id}`);

      res.json({
        success: true,
        message: "Customer updated successfully",
        data: updatedCustomer,
      });
    } catch (error) {
      logger.error("Update customer error:", error);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error:
          process.env.NODE_ENV === "development" ? error.message : undefined,
      });
    }
  }

  // Delete customer record
  static async deleteCustomer(req, res) {
    try {
      const { id } = req.params;

      // Check if customer exists
      const customer = await Customer.findById(id);
      if (!customer) {
        return res.status(404).json({
          success: false,
          message: "Customer not found",
        });
      }

      const result = await Customer.delete(id);

      logger.info(
        `Customer deletion attempt: ${id}, Success: ${result.success}`
      );

      if (result.success) {
        res.json({
          success: true,
          message: result.message,
          data: result.data,
        });
      } else {
        res.status(400).json({
          success: false,
          message: result.message,
        });
      }
    } catch (error) {
      logger.error("Delete customer error:", error);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error:
          process.env.NODE_ENV === "development" ? error.message : undefined,
      });
    }
  }

  // Get all customers with filtering and pagination
  static async getCustomers(req, res) {
    try {
      const filters = {
        search: req.query.search,
        city: req.query.city,
        state: req.query.state,
        pinCode: req.query.pinCode,
      };

      const pagination = {
        limit: req.query.limit || 10,
        offset: req.query.offset || 0,
        sortBy: req.query.sortBy || "created_at",
        sortOrder: req.query.sortOrder || "DESC",
      };

      // Validate sort parameters
      const validSortFields = [
        "first_name",
        "last_name",
        "created_at",
        "updated_at",
      ];
      const validSortOrders = ["ASC", "DESC"];

      if (!validSortFields.includes(pagination.sortBy)) {
        return res.status(400).json({
          success: false,
          message: "Invalid sort field",
        });
      }

      if (!validSortOrders.includes(pagination.sortOrder.toUpperCase())) {
        return res.status(400).json({
          success: false,
          message: "Invalid sort order",
        });
      }

      const customers = await Customer.findAll(filters, pagination);

      const totalCount =
        customers.length > 0 ? parseInt(customers[0].total_count) : 0;

      res.json({
        success: true,
        data: customers.map((customer) => ({
          ...customer,
          total_count: undefined, // Remove total_count from individual records
        })),
        pagination: {
          total: totalCount,
          limit: parseInt(pagination.limit),
          offset: parseInt(pagination.offset),
          hasMore:
            parseInt(pagination.offset) + parseInt(pagination.limit) <
            totalCount,
        },
      });
    } catch (error) {
      logger.error("Get customers error:", error);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error:
          process.env.NODE_ENV === "development" ? error.message : undefined,
      });
    }
  }

  // Clear filters
  static async clearFilters(req, res) {
    try {
      const customers = await Customer.findAll({}, { limit: 10, offset: 0 });

      res.json({
        success: true,
        message: "Filters cleared successfully",
        data: customers,
        pagination: {
          total: customers.length > 0 ? parseInt(customers[0].total_count) : 0,
          limit: 10,
          offset: 0,
        },
      });
    } catch (error) {
      logger.error("Clear filters error:", error);
      res.status(500).json({
        success: false,
        message: "Internal server error",
      });
    }
  }

  // Get customer address count
  static async getAddressInfo(req, res) {
    try {
      const { id } = req.params;

      const addressCount = await Customer.getAddressCount(id);

      res.json({
        success: true,
        data: {
          customerId: id,
          addressCount,
          hasOnlyOneAddress: addressCount === 1,
        },
      });
    } catch (error) {
      logger.error("Get address info error:", error);
      res.status(500).json({
        success: false,
        message: "Internal server error",
      });
    }
  }
}

module.exports = CustomerController;
