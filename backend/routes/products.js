const express = require('express');
const mongoose = require('mongoose');
const Product = require('../models/Product');
const categories = require('../config/categories');
const { protect } = require('../middleware/auth');
const asyncHandler = require('../lib/asyncHandler');
const escapeRegex = require('../lib/escapeRegex');
const { validate, z } = require('../lib/validate');
const { LIST_FIELDS, SORTS, cursorPage, getSortName } = require('../lib/catalogue');

const router = express.Router();
const { config } = require('../config/env');

router.get('/meta/categories', (req, res) => res.json({ success: true, categories }));

router.get('/', asyncHandler(async (req, res) => {
  if (req.query.pagination === 'cursor') {
    try {
      const page = await cursorPage(Product, req.query);
      res.set('Cache-Control', 'public, max-age=30');
      return res.json({ success: true, ...page });
    } catch (error) {
      if (error.code === 50) {
        return res.status(503).json({ success: false, message: 'The catalogue query took too long. Try narrower filters.' });
      }
      throw error;
    }
  }
  const { category, search, sort, minPrice, maxPrice, featured, newArrival, bestseller, inStock } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(48, Math.max(1, parseInt(req.query.limit, 10) || 24));

  const query = { isActive: { $ne: false } };
  if (typeof category === 'string' && category) query.category = category;
  if (featured === 'true') query.featured = true;
  if (newArrival === 'true') query.newArrival = true;
  if (bestseller === 'true') query.bestseller = true;
  if (inStock === 'true') query.stock = { $gt: 0 };
  if (minPrice || maxPrice) {
    query.price = {};
    if (minPrice && !Number.isNaN(Number(minPrice))) query.price.$gte = Number(minPrice);
    if (maxPrice && !Number.isNaN(Number(maxPrice))) query.price.$lte = Number(maxPrice);
  }
  // Search: fast indexed text search first; if it finds nothing (partial words like "kund"),
  // fall back to a prefix/substring match on name, code and tags.
  const term = typeof search === 'string' ? search.trim().slice(0, 60) : '';
  let textQuery = null;
  if (term) {
    textQuery = { ...query, $text: { $search: term } };
    const rx = new RegExp(escapeRegex(term), 'i');
    query.$or = [{ name: rx }, { sku: rx }, { tags: rx }];
  }

  const { field, direction } = SORTS[getSortName(sort)];
  const sortObj = { [field]: direction, _id: direction };

  const run = (q) => Promise.all([
    Product.countDocuments(q),
    Product.find(q).select(LIST_FIELDS).sort(sortObj).skip((page - 1) * limit).limit(limit).lean(),
  ]);
  let [total, products] = textQuery ? await run(textQuery) : await run(query);
  if (textQuery && total === 0) [total, products] = await run(query);
  // listing images: first 2 only (card + hover), keeps the response small for big catalogs
  products = products.map((p) => ({ ...p, images: (p.images || []).slice(0, 2) }));
  res.set('Cache-Control', 'public, max-age=30');
  res.json({ success: true, products, pagination: { total, page, pages: Math.ceil(total / limit), limit } });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: 'Product not found' });
  const product = await Product.findOne({ _id: req.params.id, isActive: { $ne: false } }).select('-reviews.user').lean();
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
  res.json({ success: true, product });
}));

router.post('/:id/reviews', protect, (req,res,next) => config.portfolioDemo ? res.status(403).json({success:false,message:'Public reviews are disabled in the portfolio demo'}) : next(), validate(z.object({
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
