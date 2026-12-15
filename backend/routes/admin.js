const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const { v2: cloudinary } = require('cloudinary');
const Product = require('../models/Product');
const Order = require('../models/Order');
const User = require('../models/User');
const categories = require('../config/categories');
const { protect, adminOnly } = require('../middleware/auth');
const { config } = require('../config/env');
const asyncHandler = require('../lib/asyncHandler');
const escapeRegex = require('../lib/escapeRegex');
const { validate, z } = require('../lib/validate');
const { HttpError, cancelOrder } = require('../lib/orders');

const router = express.Router();
router.use(protect, adminOnly);

const startOfDay = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const counted = { $nor: [{ paymentMethod: 'razorpay', 'paymentInfo.status': 'pending' }], orderStatus: { $ne: 'cancelled' } };

router.get('/stats', asyncHandler(async (req, res) => {
  const [totals, today, byStatus, lowStock, recent, customers, topProducts] = await Promise.all([
    Order.aggregate([{ $match: counted }, { $group: { _id: null, revenue: { $sum: '$totalAmount' }, orders: { $sum: 1 } } }]),
    Order.aggregate([{ $match: { ...counted, createdAt: { $gte: startOfDay() } } }, { $group: { _id: null, revenue: { $sum: '$totalAmount' }, orders: { $sum: 1 } } }]),
    Order.aggregate([{ $match: { $nor: [{ paymentMethod: 'razorpay', 'paymentInfo.status': 'pending' }] } }, { $group: { _id: '$orderStatus', count: { $sum: 1 } } }]),
    Product.find({ isActive: true, stock: { $lte: 2 } }).select('name stock sku images').sort({ stock: 1 }).limit(10).lean(),
    Order.find({ $nor: [{ paymentMethod: 'razorpay', 'paymentInfo.status': 'pending' }] }).sort({ createdAt: -1 }).limit(6)
      .select('orderNumber totalAmount orderStatus paymentMethod shippingAddress.name createdAt').lean(),
    User.countDocuments({ role: 'user' }),
    Order.aggregate([
      { $match: counted }, { $unwind: '$items' },
      { $group: { _id: '$items.product', name: { $first: '$items.name' }, sold: { $sum: '$items.quantity' }, revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } } } },
      { $sort: { sold: -1 } }, { $limit: 5 },
    ]),
  ]);
  res.json({
    success: true,
    revenue: totals[0]?.revenue || 0, orders: totals[0]?.orders || 0,
    todayRevenue: today[0]?.revenue || 0, todayOrders: today[0]?.orders || 0,
    byStatus: Object.fromEntries(byStatus.map((s) => [s._id, s.count])),
    lowStock, recent, customers, topProducts,
    productCount: await Product.countDocuments(),
  });
}));

/* ---------- Orders ---------- */
router.get('/orders', asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, parseInt(req.query.limit, 10) || 20);
  const query = {};
  if (req.query.includeUnpaid !== 'true') query.$nor = [{ paymentMethod: 'razorpay', 'paymentInfo.status': 'pending' }];
  if (Order.STATUSES.includes(req.query.status)) query.orderStatus = req.query.status;
  if (typeof req.query.search === 'string' && req.query.search.trim()) {
    const rx = new RegExp(escapeRegex(req.query.search.trim().slice(0, 40)), 'i');
    query.$or = [{ orderNumber: rx }, { 'shippingAddress.name': rx }, { 'shippingAddress.phone': rx }, { customerEmail: rx }];
  }
  const [total, orders] = await Promise.all([
    Order.countDocuments(query),
    Order.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
  ]);
  res.json({ success: true, orders, pagination: { total, page, pages: Math.ceil(total / limit), limit } });
}));

router.get('/orders/:id', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Order not found');
  const order = await Order.findById(req.params.id).populate('user', 'name email phone').lean();
  if (!order) throw new HttpError(404, 'Order not found');
  res.json({ success: true, order });
}));

router.patch('/orders/:id', validate(z.object({
  orderStatus: z.enum(['placed', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled']).optional(),
  courier: z.string().trim().max(60).optional(),
  trackingNumber: z.string().trim().max(60).optional(),
  adminNotes: z.string().trim().max(1000).optional(),
  markCodPaid: z.boolean().optional(),
  cancelReason: z.string().trim().max(300).optional(),
})), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Order not found');
  const order = await Order.findById(req.params.id);
  if (!order) throw new HttpError(404, 'Order not found');
  const { orderStatus, courier, trackingNumber, adminNotes, markCodPaid, cancelReason } = req.body;

  if (courier !== undefined) order.courier = courier;
  if (trackingNumber !== undefined) order.trackingNumber = trackingNumber;
  if (adminNotes !== undefined) order.adminNotes = adminNotes;
  if (markCodPaid && order.paymentMethod === 'cod') {
    order.paymentInfo.status = 'paid'; order.paymentInfo.paidAt = new Date();
  }

  if (orderStatus === 'cancelled' && order.orderStatus !== 'cancelled') {
    await cancelOrder(order, { reason: cancelReason || 'Cancelled by store', by: 'Store' });
  } else if (orderStatus && orderStatus !== order.orderStatus) {
    if (order.orderStatus === 'cancelled') throw new HttpError(400, 'A cancelled order cannot be reopened. Ask the customer to place a new order.');
    order.orderStatus = orderStatus;
    order.statusHistory.push({ status: orderStatus, note: trackingNumber ? `Tracking: ${trackingNumber}` : '' });
    if (orderStatus === 'delivered' && order.paymentMethod === 'cod') {
      order.paymentInfo.status = 'paid'; order.paymentInfo.paidAt = order.paymentInfo.paidAt || new Date();
    }
  }
  await order.save();
  res.json({ success: true, order });
}));

/* ---------- Products ---------- */
const productSchema = z.object({
  name: z.string().trim().min(2).max(140),
  sku: z.string().trim().max(40).optional().or(z.literal('')),
  description: z.string().trim().min(5).max(4000),
  price: z.coerce.number().min(1),
  originalPrice: z.coerce.number().min(0).optional().nullable(),
  category: z.enum(categories.map((c) => c.value)),
  images: z.array(z.object({ url: z.string().url(), alt: z.string().max(140).optional() })).max(8).default([]),
  stock: z.coerce.number().int().min(0).default(1),
  isActive: z.boolean().default(true),
  material: z.string().trim().max(120).optional(),
  goldPolish: z.string().trim().max(120).optional(),
  warranty: z.string().trim().max(120).optional(),
  weight: z.string().trim().max(60).optional(),
  dimensions: z.string().trim().max(100).optional(),
  careInstructions: z.string().trim().max(1000).optional(),
  color: z.array(z.string().trim().max(30)).max(10).default([]),
  occasion: z.array(z.string().trim().max(30)).max(10).default([]),
  tags: z.array(z.string().trim().max(30)).max(15).default([]),
  featured: z.boolean().default(false),
  newArrival: z.boolean().default(false),
  bestseller: z.boolean().default(false),
});

router.get('/products', asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, parseInt(req.query.limit, 10) || 30);
  const query = {};
  if (typeof req.query.search === 'string' && req.query.search.trim()) {
    const rx = new RegExp(escapeRegex(req.query.search.trim().slice(0, 40)), 'i');
    query.$or = [{ name: rx }, { sku: rx }];
  }
  if (req.query.category) query.category = String(req.query.category);
  if (req.query.stock === 'out') query.stock = 0;
  if (req.query.stock === 'low') query.stock = { $gt: 0, $lte: 2 };
  const [total, products] = await Promise.all([
    Product.countDocuments(query),
    Product.find(query).select('-reviews').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
  ]);
  res.json({ success: true, products, pagination: { total, page, pages: Math.ceil(total / limit), limit } });
}));

router.get('/products/:id', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Product not found');
  const product = await Product.findById(req.params.id).lean();
  if (!product) throw new HttpError(404, 'Product not found');
  res.json({ success: true, product });
}));

router.post('/products', validate(productSchema), asyncHandler(async (req, res) => {
  const product = await Product.create(req.body);
  res.status(201).json({ success: true, product });
}));

router.put('/products/:id', validate(productSchema), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Product not found');
  const product = await Product.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true, runValidators: true });
  if (!product) throw new HttpError(404, 'Product not found');
  res.json({ success: true, product });
}));

// Quick toggles from the product table (stock, hide/show)
router.patch('/products/:id', validate(z.object({
  stock: z.coerce.number().int().min(0).optional(), isActive: z.boolean().optional(),
  price: z.coerce.number().min(1).optional(),
})), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Product not found');
  const product = await Product.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true });
  if (!product) throw new HttpError(404, 'Product not found');
  res.json({ success: true, product });
}));

router.delete('/products/:id', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Product not found');
  await Product.findByIdAndDelete(req.params.id); // past orders keep their own copy of name/price/image
  res.json({ success: true, message: 'Product deleted' });
}));

/* ---------- Image upload (Cloudinary) ---------- */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024, files: 6 },
  fileFilter: (req, file, cb) => cb(/^image\/(jpe?g|png|webp)$/.test(file.mimetype) ? null : new Error('Only JPG, PNG or WebP images'), /^image\/(jpe?g|png|webp)$/.test(file.mimetype)),
});

router.post('/upload', (req, res, next) => {
  if (!config.cloudinaryEnabled) {
    return res.status(400).json({ success: false, message: 'Image upload is not set up. Add Cloudinary keys, or paste an image link instead.' });
  }
  next();
}, upload.array('images', 6), asyncHandler(async (req, res) => {
  cloudinary.config({ cloud_name: config.cloudinary.cloudName, api_key: config.cloudinary.apiKey, api_secret: config.cloudinary.apiSecret, secure: true });
  const urls = await Promise.all((req.files || []).map((f) => new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream(
      { folder: 'jewellery-store', transformation: [{ width: 1200, height: 1200, crop: 'limit', quality: 'auto', fetch_format: 'auto' }] },
      (err, result) => (err ? reject(err) : resolve(result.secure_url))
    ).end(f.buffer);
  })));
  res.json({ success: true, urls });
}));

module.exports = router;
