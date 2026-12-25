const mongoose = require('mongoose');
const categories = require('../config/categories');

const productSchema = new mongoose.Schema({
  name: { type: String, required: [true, 'Product name is required'], trim: true, maxlength: 140 },
  sku: { type: String, trim: true, uppercase: true },
  designSku: {type:String,trim:true,uppercase:true,maxlength:40},
  variantLabel: {type:String,trim:true,maxlength:60},
  description: { type: String, required: [true, 'Description is required'], maxlength: 4000 },
  price: { type: Number, required: [true, 'Price is required'], min: 0, max:10000000, validate:v=>Number.isSafeInteger(Math.round(v*100)) && Math.abs(v*100-Math.round(v*100))<1e-6 },
  originalPrice: { type: Number, min: 0,max:10000000,validate:v=>v==null || Math.abs(v*100-Math.round(v*100))<1e-6 },
  category: { type: String, required: true, enum: categories.map((c) => c.value) },
  images: [{ url: { type: String, required: true }, alt: String }],
  stock: { type: Number, default: 1, min: 0, validate:Number.isSafeInteger },
  revision:{type:Number,default:0},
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
// Equality filters lead each index, followed by the ordered cursor keys.
// MongoDB can read the price indexes in reverse for price-high. Keep both
// global and category-specific indexes since category is optional.
productSchema.index({ isActive: 1, createdAt: -1, _id: -1 }, { name: 'catalogue_active_newest' });
productSchema.index({ isActive: 1, category: 1, createdAt: -1, _id: -1 }, { name: 'catalogue_category_newest' });
productSchema.index({ isActive: 1, price: 1, _id: 1 }, { name: 'catalogue_active_price' });
productSchema.index({ isActive: 1, category: 1, price: 1, _id: 1 }, { name: 'catalogue_category_price' });
productSchema.index({ isActive: 1, 'ratings.average': -1, _id: -1 }, { name: 'catalogue_active_rating' });
productSchema.index({ isActive: 1, category: 1, 'ratings.average': -1, _id: -1 }, { name: 'catalogue_category_rating' });
for (const flag of ['featured', 'newArrival', 'bestseller']) {
  productSchema.index({ isActive: 1, [flag]: 1, createdAt: -1, _id: -1 }, { name: `catalogue_${flag}_newest` });
}
productSchema.index({ sku: 1 });
productSchema.index({designSku:1,variantLabel:1},{unique:true,name:'design_variant_unique',partialFilterExpression:{designSku:{$type:'string',$gt:''},variantLabel:{$type:'string',$gt:''}}});
productSchema.index({sku:1},{unique:true,name:'sku_unique_nonempty',partialFilterExpression:{sku:{$type:'string',$gt:''}}});

module.exports = mongoose.model('Product', productSchema);
