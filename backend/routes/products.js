const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const sampleProducts = require('../data/sampleProducts');
const { protect, adminOnly } = require('../middleware/auth');

const seedProductsIfEmpty = async () => {
  const existing = await Product.countDocuments();
  if (existing === 0) {
    const products = await Product.insertMany(sampleProducts);
    console.log(`🛍️ Auto-seeded ${products.length} demo products`);
    return products.length;
  }
  return 0;
};

// Browser-friendly seed route for development/testing
router.get('/seed/sample', async (req, res) => {
  try {
    await Product.deleteMany({});
    const products = await Product.insertMany(sampleProducts);
    res.json({ success: true, message: `${products.length} products seeded`, count: products.length });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get all products with filters
router.get('/', async (req, res) => {
  try {
    // In development, make sure a first-time empty MongoDB still shows products.
    await seedProductsIfEmpty();

    const { category, search, sort, minPrice, maxPrice, featured, newArrival, bestseller, page = 1, limit = 12 } = req.query;
    
    let query = {};
    
    if (category) {
      const sareeCategories = ['saree', 'silk-saree', 'cotton-saree', 'designer-saree', 'bridal-saree'];
      const jewelryCategories = ['jewelry', 'necklace', 'earrings', 'bangles', 'rings', 'anklets', 'accessories'];

      if (category === 'saree') query.category = { $in: sareeCategories.filter(c => c !== 'saree') };
      else if (category === 'jewelry') query.category = { $in: jewelryCategories.filter(c => c !== 'jewelry') };
      else query.category = category;
    }
    if (featured === 'true') query.featured = true;
    if (newArrival === 'true') query.newArrival = true;
    if (bestseller === 'true') query.bestseller = true;
    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = Number(minPrice);
      if (maxPrice) query.price.$lte = Number(maxPrice);
    }
    if (search) {
      query.$text = { $search: search };
    }

    let sortObj = { createdAt: -1 };
    if (sort === 'price-low') sortObj = { price: 1 };
    if (sort === 'price-high') sortObj = { price: -1 };
    if (sort === 'rating') sortObj = { 'ratings.average': -1 };
    if (sort === 'newest') sortObj = { createdAt: -1 };

    const skip = (Number(page) - 1) * Number(limit);
    const total = await Product.countDocuments(query);
    const products = await Product.find(query).sort(sortObj).skip(skip).limit(Number(limit));

    res.json({
      success: true,
      products,
      pagination: {
        total,
        page: Number(page),
        pages: Math.ceil(total / Number(limit)),
        limit: Number(limit)
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Seed sample products
router.post('/seed/sample', async (req, res) => {
  try {
    await Product.deleteMany({});
    const products = await Product.insertMany(sampleProducts);
    res.json({ success: true, message: `${products.length} products seeded`, count: products.length });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});


// Get single product
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).populate('reviews.user', 'name');
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    res.json({ success: true, product });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Add review
router.post('/:id/reviews', protect, async (req, res) => {
  try {
    const { rating, comment } = req.body;
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

    const alreadyReviewed = product.reviews.find(r => r.user.toString() === req.user._id.toString());
    if (alreadyReviewed) {
      return res.status(400).json({ success: false, message: 'You already reviewed this product' });
    }

    product.reviews.push({ user: req.user._id, name: req.user.name, rating, comment });
    product.ratings.count = product.reviews.length;
    product.ratings.average = product.reviews.reduce((acc, r) => acc + r.rating, 0) / product.reviews.length;
    await product.save();

    res.status(201).json({ success: true, message: 'Review added' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Admin: Create product
router.post('/', protect, adminOnly, async (req, res) => {
  try {
    const product = await Product.create(req.body);
    res.status(201).json({ success: true, product });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Admin: Update product
router.put('/:id', protect, adminOnly, async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    res.json({ success: true, product });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Admin: Delete product
router.delete('/:id', protect, adminOnly, async (req, res) => {
  try {
    await Product.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Product deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});


module.exports = router;