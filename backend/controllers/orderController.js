import Order, { ORDER_STATUSES } from '../models/Order.js';
import Product from '../models/Product.js';

// @desc    Create an order and atomically reduce stock
// @route   POST /api/orders
export const createOrder = async (req, res, next) => {
  try {
    const { productId, quantity } = req.body;
    const qty = Number(quantity);

    if (!productId || !Number.isInteger(qty) || qty < 1) {
      res.status(400);
      throw new Error('Valid product selection and integer quantity >= 1 are required.');
    }

    // Atomic check-and-decrement prevents overselling under concurrent requests
    const updatedProduct = await Product.findOneAndUpdate(
      { _id: productId, stock: { $gte: qty } },
      { $inc: { stock: -qty } },
      { new: true }
    );

    if (!updatedProduct) {
      const exists = await Product.findById(productId);
      if (!exists) {
        res.status(404);
        throw new Error('Selected product does not exist.');
      }
      res.status(400);
      throw new Error(
        `Insufficient stock. Requested: ${qty}, Available: ${exists.stock}.`
      );
    }

    const totalAmount = Number((updatedProduct.price * qty).toFixed(2));

    try {
      const order = await Order.create({
        product: updatedProduct._id,
        productSnapshot: {
          productId: updatedProduct.productId,
          name: updatedProduct.name,
          unitPrice: updatedProduct.price,
        },
        quantity: qty,
        totalAmount,
        status: 'Pending',
      });

      res.status(201).json(order);
    } catch (orderErr) {
      // Compensating rollback if order document creation fails
      await Product.findByIdAndUpdate(updatedProduct._id, { $inc: { stock: qty } });
      throw orderErr;
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Get all orders (with optional status filter)
// @route   GET /api/orders?status=...
export const getOrders = async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = {};

    if (status && status !== 'All') {
      if (!ORDER_STATUSES.includes(status)) {
        res.status(400);
        throw new Error(`Invalid status filter: ${status}`);
      }
      filter.status = status;
    }

    const orders = await Order.find(filter).sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    next(error);
  }
};

// @desc    Update order status and restore stock if cancelled
// @route   PATCH /api/orders/:id/status
export const updateOrderStatus = async (req, res, next) => {
  try {
    const { status } = req.body;

    if (!ORDER_STATUSES.includes(status)) {
      res.status(400);
      throw new Error(`Status must be one of: ${ORDER_STATUSES.join(', ')}`);
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      res.status(404);
      throw new Error('Order not found.');
    }

    if (order.status === status) {
      return res.json(order);
    }

    if (order.status === 'Cancelled') {
      res.status(400);
      throw new Error('Cancelled orders cannot be modified once stock has been restored.');
    }

    // Atomically mark Cancelled first so concurrent requests cannot restore stock twice
    if (status === 'Cancelled') {
      const cancelledOrder = await Order.findOneAndUpdate(
        { _id: order._id, status: { $ne: 'Cancelled' } },
        { $set: { status: 'Cancelled' } },
        { new: true }
      );

      if (cancelledOrder) {
        await Product.findByIdAndUpdate(order.product, {
          $inc: { stock: order.quantity },
        });
      }

      return res.json(cancelledOrder);
    }

    order.status = status;
    const updatedOrder = await order.save();
    res.json(updatedOrder);
  } catch (error) {
    next(error);
  }
};
