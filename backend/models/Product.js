const mongoose = require('mongoose');
const categories = require('../config/categories');

const productSchema = new mongoose.Schema({
  name: { type: String, required: [true, 'Product name is required'], trim: true, maxlength: 140 },
  sku: { type: String, trim: true, uppercase: true },
  description: { type: String, required: [true, 'Description is required'], maxlength: 4000 },
  price: { type: Number, required: [true, 'Price is required'], min: 0 },
  originalPrice: { type: Number, min: 0 },
  category: { type: String, required: true, enum: categories.map((c) => c.value) },
  images: [{ url: { type: String, required: true }, alt: String }],
  stock: { type: Number, default: 1, min: 0 },
  isActive: { type: Boolean, default: true },

  // Rolled-gold specific details
  material: { type: String, default: 'Rolled Gold' },
  goldPolish: String,          // e.g. "1 Gram Gold Polish"
  warranty: String,            // e.g. "6 months colour guarantee"
  weight: String,
  dimensions: String,
  careInstructions: String,
  color: [String],
  occasion: [String],
  tags: [String],

  featured: { type: Boolean, default: false },
  newArrival: { type: Boolean, default: false },
  bestseller: { type: Boolean, default: false },

  ratings: { average: { type: Number, default: 0 }, count: { type: Number, default: 0 } },
  reviews: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    name: String,
    rating: { type: Number, min: 1, max: 5 },
    comment: { type: String, maxlength: 1000 },
    createdAt: { type: Date, default: Date.now },
  }],
}, { timestamps: true });

productSchema.index({ name: 'text', description: 'text', tags: 'text' });
productSchema.index({ category: 1, isActive: 1, createdAt: -1 });

module.exports = mongoose.model('Product', productSchema);
