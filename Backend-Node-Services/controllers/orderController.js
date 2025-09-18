const Customer = require("../models/Customer");
const logger = require("../utils/logger");
const Joi = require("joi");

// Validation schema for order data
const orderSchema = Joi.object({
  orderNumber: Joi.string().required(),
  totalAmount: Joi.number().positive().required(),
  orderStatus: Joi.string()
    .valid(
      "pending",
      "confirmed",
      "processing",
      "shipped",
      "delivered",
      "cancelled"
    )
    .default("pending"),
  shippingAddress: Joi.string().required(),
  items: Joi.array()
    .items(
      Joi.object({
        productId: Joi.string().required(),
        productName: Joi.string().required(),
        quantity: Joi.number().positive().required(),
        unitPrice: Joi.number().positive().required(),
        totalPrice: Joi.number().positive().required(),
      })
    )
    .min(1)
    .required(),
  deliveryDate: Joi.date().optional(),
  paymentMethod: Joi.string()
    .valid(
      "credit_card",
      "debit_card",
      "upi",
      "net_banking",
      "cash_on_delivery",
      "wallet"
    )
    .required(),
});

class OrderController {
  // Add order history for a customer
  // In controllers/orderController.js - Update the addOrderHistory method
  static async addOrderHistory(req, res) {
    try {
      const { customerId } = req.params;

      console.log("Adding order for customer:", customerId);
      console.log("Order data:", req.body);

      // Validate customer exists
      const customer = await Customer.findById(customerId);
      if (!customer) {
        return res.status(404).json({
          success: false,
          message: "Customer not found",
        });
      }

      // Validate order data
      const { error, value: orderData } = orderSchema.validate(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          message: "Order validation failed",
          errors: error.details,
        });
      }

      // Check for duplicate order number BEFORE inserting
      const existingOrders = await Customer.getOrderHistory(customerId);
      const duplicateOrder = existingOrders.find(
        (order) => order.order_number === orderData.orderNumber
      );

      if (duplicateOrder) {
        return res.status(409).json({
          success: false,
          message: `Order number '${orderData.orderNumber}' already exists for this customer`,
          existingOrder: {
            id: duplicateOrder.id,
            orderNumber: duplicateOrder.order_number,
            createdAt: duplicateOrder.created_at,
          },
          suggestion: "Please use a unique order number",
        });
      }

      // Add order history
      const newOrder = await Customer.addOrderHistory(customerId, orderData);

      logger.info(
        `Order history added for customer ${customerId}: ${newOrder.id}`
      );

      // Safe JSON parsing
      let parsedItems;
      try {
        parsedItems =
          typeof newOrder.items === "string"
            ? JSON.parse(newOrder.items)
            : newOrder.items;
      } catch (parseError) {
        console.error("Error parsing items:", parseError);
        parsedItems = [];
      }

      res.status(201).json({
        success: true,
        message: "Order history added successfully",
        data: {
          ...newOrder,
          items: parsedItems,
        },
      });
    } catch (error) {
      // Handle database-specific errors
      if (
        error.code === "23505" &&
        error.constraint === "customer_orders_order_number_key"
      ) {
        return res.status(409).json({
          success: false,
          message: "Duplicate order number detected",
          details: `Order number '${req.body.orderNumber}' already exists in the system`,
          errorCode: "DUPLICATE_ORDER_NUMBER",
          suggestion:
            "Please use a unique order number like ORD-2025-002, ORD-2025-003, etc.",
        });
      }

      logger.error("Add order history error:", error);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error:
          process.env.NODE_ENV === "development" ? error.message : undefined,
      });
    }
  }

  // Get order history for a customer
  static async getOrderHistory(req, res) {
    try {
      const { customerId } = req.params;

      // Validate customer exists
      const customer = await Customer.findById(customerId);
      if (!customer) {
        return res.status(404).json({
          success: false,
          message: "Customer not found",
        });
      }

      // Extract filters from query parameters
      const filters = {
        status: req.query.status,
        fromDate: req.query.fromDate,
        toDate: req.query.toDate,
        limit: parseInt(req.query.limit) || 50,
      };

      const orderHistory = await Customer.getOrderHistory(customerId, filters);

      // SAFE JSON PARSING for each order
      const formattedOrders = orderHistory.map((order) => {
        let parsedItems;
        try {
          parsedItems =
            typeof order.items === "string"
              ? JSON.parse(order.items)
              : order.items || [];
        } catch (parseError) {
          console.error("Error parsing items for order:", order.id);
          parsedItems = [];
        }

        return {
          ...order,
          items: parsedItems,
        };
      });

      res.json({
        success: true,
        message: "Order history retrieved successfully",
        data: {
          customerId,
          totalOrders: formattedOrders.length,
          orders: formattedOrders,
        },
      });
    } catch (error) {
      logger.error("Get order history error:", error);
      res.status(500).json({
        success: false,
        message: "Internal server error",
      });
    }
  }
}

module.exports = OrderController;
