const express = require('express');
const mongoose = require('mongoose');
const Product = require('../models/Product');
const categories = require('../config/categories');
const { protect } = require('../middleware/auth');
const asyncHandler = require('../lib/asyncHandler');
const escapeRegex = require('../lib/escapeRegex');
const { validate, z } = require('../lib/validate');

const router = express.Router();

router.get('/meta/categories', (req, res) => res.json({ success: true, categories }));

router.get('/', asyncHandler(async (req, res) => {
  const { category, search, sort, minPrice, maxPrice, featured, newArrival, bestseller } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(60, Math.max(1, parseInt(req.query.limit, 10) || 12));

  const query = { isActive: true };
  if (typeof category === 'string' && category) query.category = category;
  if (featured === 'true') query.featured = true;
  if (newArrival === 'true') query.newArrival = true;
  if (bestseller === 'true') query.bestseller = true;
  if (minPrice || maxPrice) {
    query.price = {};
    if (minPrice && !Number.isNaN(Number(minPrice))) query.price.$gte = Number(minPrice);
    if (maxPrice && !Number.isNaN(Number(maxPrice))) query.price.$lte = Number(maxPrice);
  }
  if (typeof search === 'string' && search.trim()) {
    const rx = new RegExp(escapeRegex(search.trim().slice(0, 60)), 'i');
    query.$or = [{ name: rx }, { tags: rx }, { description: rx }, { sku: rx }];
  }

  const sortMap = {
    'price-low': { price: 1 }, 'price-high': { price: -1 },
    rating: { 'ratings.average': -1 }, newest: { createdAt: -1 },
  };
  const sortObj = sortMap[sort] || { createdAt: -1 };

  const [total, products] = await Promise.all([
    Product.countDocuments(query),
    Product.find(query).select('-reviews').sort(sortObj).skip((page - 1) * limit).limit(limit).lean(),
  ]);
  res.json({ success: true, products, pagination: { total, page, pages: Math.ceil(total / limit), limit } });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: 'Product not found' });
  const product = await Product.findOne({ _id: req.params.id, isActive: true }).lean();
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
  res.json({ success: true, product });
}));

router.post('/:id/reviews', protect, validate(z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional(),
})), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: 'Product not found' });
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
  if (product.reviews.some((r) => r.user && r.user.toString() === req.user._id.toString())) {
    return res.status(400).json({ success: false, message: 'You already reviewed this product' });
  }
  product.reviews.push({ user: req.user._id, name: req.user.name, rating: req.body.rating, comment: req.body.comment });
  product.ratings.count = product.reviews.length;
  product.ratings.average = Math.round((product.reviews.reduce((a, r) => a + r.rating, 0) / product.reviews.length) * 10) / 10;
  await product.save();
  res.status(201).json({ success: true, message: 'Thanks for your review!' });
}));

module.exports = router;
