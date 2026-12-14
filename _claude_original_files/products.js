const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const { protect, adminOnly } = require('../middleware/auth');

// Get all products with filters
router.get('/', async (req, res) => {
  try {
    const { category, search, sort, minPrice, maxPrice, featured, newArrival, bestseller, page = 1, limit = 12 } = req.query;
    
    let query = {};
    
    if (category) query.category = category;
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

// Seed sample products
router.post('/seed/sample', async (req, res) => {
  try {
    await Product.deleteMany({});
    const sampleProducts = [
      {
        name: 'Royal Kundan Necklace Set',
        description: 'Exquisite Kundan necklace set with matching earrings. Handcrafted by master artisans using traditional techniques. Perfect for weddings and festive occasions.',
        price: 4599,
        originalPrice: 6999,
        category: 'necklace',
        images: [{ url: 'https://images.unsplash.com/photo-1601121141461-9d6647bef0a1?w=500', alt: 'Kundan Necklace' }],
        material: 'Gold-plated brass with Kundan stones',
        color: ['Gold', 'Multi'],
        occasion: ['Wedding', 'Festival', 'Party'],
        featured: true, bestseller: true,
        ratings: { average: 4.8, count: 124 },
        tags: ['kundan', 'necklace', 'bridal', 'gold']
      },
      {
        name: 'Pure Silk Kanjivaram Saree',
        description: 'Authentic Kanjivaram silk saree with rich zari border. Woven with pure mulberry silk threads. A timeless piece that embodies the grandeur of South Indian weaving tradition.',
        price: 12999,
        originalPrice: 18000,
        category: 'silk-saree',
        images: [{ url: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=500', alt: 'Kanjivaram Silk Saree' }],
        material: 'Pure Mulberry Silk with Zari',
        color: ['Red', 'Gold'],
        occasion: ['Wedding', 'Temple', 'Festival'],
        featured: true, newArrival: true,
        ratings: { average: 4.9, count: 89 },
        tags: ['kanjivaram', 'silk', 'saree', 'traditional']
      },
      {
        name: 'Temple Jewelry Earrings',
        description: 'Traditional temple jewelry earrings inspired by South Indian temple architecture. Features deity motifs with ruby and emerald accents.',
        price: 2199,
        originalPrice: 3200,
        category: 'earrings',
        images: [{ url: 'https://images.unsplash.com/photo-1535632787350-4e68ef0ac584?w=500', alt: 'Temple Earrings' }],
        material: 'Gold-plated with semi-precious stones',
        color: ['Gold', 'Red', 'Green'],
        occasion: ['Festival', 'Wedding', 'Puja'],
        featured: true,
        ratings: { average: 4.7, count: 203 },
        tags: ['temple', 'earrings', 'traditional', 'south-indian']
      },
      {
        name: 'Banarasi Georgette Saree',
        description: 'Elegant Banarasi georgette saree with intricate woven patterns. Lightweight and easy to drape, perfect for evening parties and celebrations.',
        price: 3799,
        originalPrice: 5500,
        category: 'designer-saree',
        images: [{ url: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=500', alt: 'Banarasi Saree' }],
        material: 'Georgette with Banarasi weave',
        color: ['Purple', 'Gold'],
        occasion: ['Party', 'Wedding', 'Festival'],
        bestseller: true,
        ratings: { average: 4.6, count: 156 },
        tags: ['banarasi', 'georgette', 'saree', 'party']
      },
      {
        name: 'Gold Plated Bangles Set (12 pcs)',
        description: 'Set of 12 intricately designed gold-plated bangles. Perfect for everyday wear or special occasions. Comes in a beautiful gift box.',
        price: 1299,
        originalPrice: 2000,
        category: 'bangles',
        images: [{ url: 'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?w=500', alt: 'Gold Bangles' }],
        material: 'Gold-plated brass',
        color: ['Gold'],
        occasion: ['Daily', 'Festival', 'Wedding'],
        bestseller: true,
        ratings: { average: 4.5, count: 312 },
        tags: ['bangles', 'gold', 'set', 'traditional']
      },
      {
        name: 'Meenakari Choker Set',
        description: 'Vibrant Meenakari choker necklace with matching earrings. Features traditional Rajasthani enamel work in bright jewel tones.',
        price: 2899,
        originalPrice: 4200,
        category: 'necklace',
        images: [{ url: 'https://images.unsplash.com/photo-1506630448388-4e683c67ddb0?w=500', alt: 'Meenakari Choker' }],
        material: 'Silver-plated with meenakari enamel',
        color: ['Silver', 'Multi'],
        occasion: ['Festival', 'Party', 'Wedding'],
        newArrival: true,
        ratings: { average: 4.7, count: 78 },
        tags: ['meenakari', 'choker', 'rajasthani', 'colorful']
      },
      {
        name: 'Chanderi Cotton Saree',
        description: 'Breathable Chanderi cotton saree with delicate woven motifs. Light as a feather, perfect for summer occasions and office wear.',
        price: 1899,
        originalPrice: 2800,
        category: 'cotton-saree',
        images: [{ url: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=500', alt: 'Chanderi Cotton Saree' }],
        material: 'Pure Chanderi Cotton',
        color: ['Ivory', 'Gold'],
        occasion: ['Office', 'Casual', 'Festival'],
        newArrival: true,
        ratings: { average: 4.4, count: 94 },
        tags: ['chanderi', 'cotton', 'saree', 'casual']
      },
      {
        name: 'Diamond-Cut Ring Set',
        description: 'Set of 3 stackable rings with diamond-cut finish. Adjustable size fits most fingers. Elegant for everyday wear.',
        price: 899,
        originalPrice: 1400,
        category: 'rings',
        images: [{ url: 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=500', alt: 'Diamond Cut Rings' }],
        material: 'Sterling silver with diamond-cut',
        color: ['Silver'],
        occasion: ['Daily', 'Casual', 'Party'],
        ratings: { average: 4.3, count: 189 },
        tags: ['rings', 'silver', 'stackable', 'everyday']
      },
      {
        name: 'Bridal Lehenga Style Saree',
        description: 'Spectacular bridal saree with heavy embroidery work. Features sequin and thread embellishments on premium satin fabric.',
        price: 15999,
        originalPrice: 25000,
        category: 'bridal-saree',
        images: [{ url: 'https://images.unsplash.com/photo-1617627143233-6d5a26b3da9e?w=500', alt: 'Bridal Saree' }],
        material: 'Premium Satin with hand embroidery',
        color: ['Red', 'Gold'],
        occasion: ['Wedding', 'Bridal'],
        featured: true,
        ratings: { average: 4.9, count: 45 },
        tags: ['bridal', 'saree', 'embroidery', 'wedding']
      },
      {
        name: 'Oxidized Silver Anklets',
        description: 'Traditional oxidized silver anklets with hanging bells. Perfect for classical dance performances and festive wear.',
        price: 699,
        originalPrice: 1100,
        category: 'anklets',
        images: [{ url: 'https://images.unsplash.com/photo-1509941943102-10c232535736?w=500', alt: 'Silver Anklets' }],
        material: 'Oxidized silver-plated brass',
        color: ['Silver'],
        occasion: ['Festival', 'Dance', 'Casual'],
        ratings: { average: 4.6, count: 234 },
        tags: ['anklets', 'oxidized', 'silver', 'bells']
      },
      {
        name: 'Polki Diamond Maang Tikka',
        description: 'Royal Polki diamond Maang Tikka with pearl drops. Handcrafted bridal headpiece that adds regal elegance to any bridal look.',
        price: 5499,
        originalPrice: 8000,
        category: 'accessories',
        images: [{ url: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=500', alt: 'Maang Tikka' }],
        material: 'Gold-plated with Polki stones and pearls',
        color: ['Gold', 'White'],
        occasion: ['Wedding', 'Bridal'],
        newArrival: true, featured: true,
        ratings: { average: 4.8, count: 67 },
        tags: ['maangtikka', 'polki', 'bridal', 'headpiece']
      },
      {
        name: 'Linen Handloom Saree',
        description: 'Contemporary linen handloom saree with minimalist design. Sustainable fashion meets traditional weaving. Great for modern working women.',
        price: 2299,
        originalPrice: 3500,
        category: 'cotton-saree',
        images: [{ url: 'https://images.unsplash.com/photo-1594938298603-c8148c4b4057?w=500', alt: 'Linen Saree' }],
        material: 'Pure handloom linen',
        color: ['Beige', 'Brown'],
        occasion: ['Office', 'Casual', 'Everyday'],
        ratings: { average: 4.5, count: 112 },
        tags: ['linen', 'handloom', 'saree', 'sustainable', 'modern']
      }
    ];

    const products = await Product.insertMany(sampleProducts);
    res.json({ success: true, message: `${products.length} products seeded`, count: products.length });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;