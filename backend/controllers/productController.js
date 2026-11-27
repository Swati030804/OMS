import Product from '../models/Product.js';
import Order from '../models/Order.js';

// @desc    Add a new product
// @route   POST /api/products
export const createProduct = async (req, res, next) => {
  try {
    const { productId, name, price, stock } = req.body;

    if (!productId || !name || price === undefined || stock === undefined) {
      res.status(400);
      throw new Error('All fields (productId, name, price, stock) are required.');
    }

    const existing = await Product.findOne({ productId: productId.trim().toUpperCase() });
    if (existing) {
      res.status(409);
      throw new Error(`Product with ID "${productId}" already exists.`);
    }

    const product = await Product.create({
      productId,
      name,
      price: Number(price),
      stock: Number(stock),
    });

    res.status(201).json(product);
  } catch (error) {
    next(error);
  }
};

// @desc    Get all products (with optional search by name or productId)
// @route   GET /api/products?search=...
export const getProducts = async (req, res, next) => {
  try {
    const { search } = req.query;
    const filter = {};

    if (search && search.trim() !== '') {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [{ name: regex }, { productId: regex }];
    }

    const products = await Product.find(filter).sort({ createdAt: -1 });
    res.json(products);
  } catch (error) {
    next(error);
  }
};

// @desc    Update product details
// @route   PUT /api/products/:id
export const updateProduct = async (req, res, next) => {
  try {
    const { productId, name, price, stock } = req.body;

    const product = await Product.findById(req.params.id);
    if (!product) {
      res.status(404);
      throw new Error('Product not found.');
    }

    if (productId && productId.trim().toUpperCase() !== product.productId) {
      const duplicate = await Product.findOne({ productId: productId.trim().toUpperCase() });
      if (duplicate) {
        res.status(409);
        throw new Error(`Product ID "${productId}" is already in use.`);
      }
      product.productId = productId.trim().toUpperCase();
    }

    if (name !== undefined) product.name = name;
    if (price !== undefined) product.price = Number(price);
    if (stock !== undefined) product.stock = Number(stock);

    const updated = await product.save();
    res.json(updated);
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a product
// @route   DELETE /api/products/:id
export const deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      res.status(404);
      throw new Error('Product not found.');
    }

    const activeOrders = await Order.countDocuments({
      product: product._id,
      status: { $in: ['Pending', 'Processing'] },
    });

    if (activeOrders > 0) {
      res.status(400);
      throw new Error('Cannot delete product with Pending or Processing orders.');
    }

    await product.deleteOne();
    res.json({ message: 'Product deleted successfully', id: req.params.id });
  } catch (error) {
    next(error);
  }
};
