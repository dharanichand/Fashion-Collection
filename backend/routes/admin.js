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
const { validateImage }=require('../lib/imageMetadata');
const { HttpError,cancelOrder,transaction,recordMovement } = require('../lib/orders');

const router = express.Router();
router.use(protect, adminOnly);

const startOfDay = () => {const offset=330*60000;const d=new Date(Date.now()+offset);d.setUTCHours(0,0,0,0);return new Date(d.getTime()-offset);};
const counted = { $nor: [{ paymentMethod: 'razorpay', 'paymentInfo.status': 'pending' }], orderStatus: { $ne: 'cancelled' } };

router.get('/stats', asyncHandler(async (req, res) => {
  const since=new Date(Date.now()-30*86400000);
  const recentFilter={createdAt:{$gte:since}};
  const [totals, today, byStatus, lowStock, recent, customers, topProducts] = await Promise.all([
    Order.aggregate([{ $match: {...counted,...recentFilter} }, { $group: { _id: null, revenue: { $sum: { $cond: [{ $eq: ['$paymentInfo.status','paid'] }, '$totalAmount', 0] } }, orders: { $sum: 1 } } }]).option({maxTimeMS:4000}),
    Order.aggregate([{ $match: { ...counted, createdAt: { $gte: startOfDay() } } }, { $group: { _id: null, revenue: { $sum: { $cond: [{ $eq: ['$paymentInfo.status','paid'] }, '$totalAmount', 0] } }, orders: { $sum: 1 } } }]).option({maxTimeMS:4000}),
    Order.aggregate([{ $match: recentFilter }, { $group: { _id: '$orderStatus', count: { $sum: 1 } } }]).option({maxTimeMS:4000}),
    Product.find({ isActive: true, stock: { $lte: 2 } }).select('name stock sku images').sort({ stock: 1 }).limit(10).maxTimeMS(4000).lean(),
    Order.find({ $nor: [{ paymentMethod: 'razorpay', 'paymentInfo.status': 'pending' }] }).sort({ createdAt: -1 }).limit(6)
      .select('orderNumber totalAmount orderStatus paymentMethod shippingAddress.name createdAt').maxTimeMS(4000).lean(),
    User.countDocuments({role:'user',createdAt:{$gte:since}}).maxTimeMS(4000),
    Order.aggregate([
      { $match: { ...counted,...recentFilter, 'paymentInfo.status':'paid' } }, { $unwind: '$items' },
      { $group: { _id: '$items.product', name: { $first: '$items.name' }, sold: { $sum: '$items.quantity' }, revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } } } },
      { $sort: { sold: -1 } }, { $limit: 5 },
    ]).option({maxTimeMS:4000}),
  ]);
  res.json({
    success: true,
    revenue: totals[0]?.revenue || 0, orders: totals[0]?.orders || 0,
    todayRevenue: today[0]?.revenue || 0, todayOrders: today[0]?.orders || 0,
    byStatus: Object.fromEntries(byStatus.map((s) => [s._id, s.count])),
    lowStock, recent, customers, topProducts,
    productCount: await Product.countDocuments().maxTimeMS(4000), periodDays:30,
  });
}));

/* ---------- Orders ---------- */
router.get('/orders', asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
  if (page * limit > 10000) throw new HttpError(400, 'Narrow the order filters before browsing deeper.');
  const query = {};
  if (req.query.includeUnpaid === 'false') query.$nor = [{ paymentMethod: 'razorpay', 'paymentInfo.status': 'pending' }];
  if (Order.STATUSES.includes(req.query.status)) query.orderStatus = req.query.status;
  if (typeof req.query.search === 'string' && req.query.search.trim()) {
    const rx = new RegExp(escapeRegex(req.query.search.trim().slice(0, 40)), 'i');
    query.$or = [{ orderNumber: rx }, { 'shippingAddress.name': rx }, { 'shippingAddress.phone': rx }, { customerEmail: rx }];
  }
  const [total, orders] = await Promise.all([
    Order.countDocuments(query).maxTimeMS(4000),
    Order.find(query).sort({ createdAt: -1,_id:-1 }).skip((page - 1) * limit).limit(limit).maxTimeMS(4000).lean(),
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
  const { orderStatus, courier, trackingNumber, adminNotes, markCodPaid, cancelReason } = req.body;
  const order = await Order.findById(req.params.id);
  if (!order) throw new HttpError(404, 'Order not found');
  if (orderStatus === 'cancelled') {
    const updated = await cancelOrder(order, {reason:cancelReason || 'Cancelled by store',by:'Store'});
    return res.json({success:true,order:updated});
  }
  const allowed = {placed:['confirmed'],confirmed:['processing'],processing:['shipped'],shipped:['delivered'],delivered:[],cancelled:[]};
  const updated = await transaction(async session => {
    const current = await Order.findById(req.params.id).session(session);
    if (!current) throw new HttpError(404,'Order not found');
    if (markCodPaid) {
      if (current.paymentMethod !== 'cod' || current.orderStatus !== 'shipped') throw new HttpError(409,'COD cash must be collected on delivery.');
      if(current.paymentInfo.status!=='paid'){current.paymentInfo.status='paid'; current.paymentInfo.paidAt = new Date();}
    }
    if (orderStatus && orderStatus !== current.orderStatus) {
      if (!allowed[current.orderStatus].includes(orderStatus)) throw new HttpError(409,'Invalid order transition');
      if (current.paymentMethod === 'razorpay' && current.paymentInfo.status !== 'paid') throw new HttpError(409,'Confirm captured payment before fulfilment');
      if (orderStatus === 'delivered' && current.paymentInfo.status !== 'paid') throw new HttpError(409,'Record payment before marking delivered');
      current.orderStatus = orderStatus;
      current.statusHistory.push({status:orderStatus,note:trackingNumber ? `Tracking: ${trackingNumber}` : ''});
    }
    if (courier !== undefined) current.courier=courier;
    if (trackingNumber !== undefined) current.trackingNumber=trackingNumber;
    if (adminNotes !== undefined) current.adminNotes=adminNotes;
    await current.save({session});
    return current;
  });
  res.json({success:true,order:updated});
}));

/* ---------- Products ---------- */
const revisionFilter=n=>n===0?{$or:[{revision:0},{revision:{$exists:false}}]}:{revision:n};
const productImageUrl=z.string().max(2048).refine(value=>{
  if(/^\/(?:atelier|catalogue|campaign)-[a-z0-9-]+\.webp$/.test(value))return true;
  try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.hostname==='res.cloudinary.com'}catch{return false}
},'Use a catalogue fixture or an HTTPS Cloudinary image');
const productSchema = z.object({
  name: z.string().trim().min(2).max(140),
  sku: z.string().trim().min(1).max(40).transform(v=>v.toUpperCase()),
  designSku:z.string().trim().max(40).transform(v=>v.toUpperCase()).optional(),
  variantLabel:z.string().trim().max(60).optional(),
  description: z.string().trim().min(5).max(4000),
  price: z.coerce.number().min(1).max(10000000).refine(v=>Math.abs(v*100-Math.round(v*100))<1e-6,'Use at most two decimal places'),
  originalPrice: z.coerce.number().min(0).max(10000000).refine(v=>Math.abs(v*100-Math.round(v*100))<1e-6,'Use at most two decimal places').optional().nullable(),
  category: z.enum(categories.map((c) => c.value)),
  images: z.array(z.object({ url: productImageUrl, alt: z.string().max(140).optional() })).max(8).default([]),
  stock: z.coerce.number().int().min(0).default(1),
  expectedStock: z.coerce.number().int().min(0).optional(),expectedRevision:z.number().int().nonnegative().optional(),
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
}).refine(x=>Boolean(x.designSku)===Boolean(x.variantLabel),'A grouped variant requires both design SKU and size label');

router.get('/products', asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30));
  if (page * limit > 10000) throw new HttpError(400, 'Narrow the product filters before browsing deeper.');
  const query = {};
  if (typeof req.query.search === 'string' && req.query.search.trim()) {
    const rx = new RegExp(escapeRegex(req.query.search.trim().slice(0, 40)), 'i');
    query.$or = [{ name: rx }, { sku: rx }];
  }
  if (req.query.category) query.category = String(req.query.category);
  if (req.query.stock === 'out') query.stock = 0;
  if (req.query.stock === 'low') query.stock = { $gt: 0, $lte: 2 };
  const [total, products] = await Promise.all([
    Product.countDocuments(query).maxTimeMS(4000),
    Product.find(query).select('-reviews').sort({ createdAt: -1,_id:-1 }).skip((page - 1) * limit).limit(limit).maxTimeMS(4000).lean(),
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
  const { expectedStock,expectedRevision, ...input } = req.body;
  const product=await transaction(async session=>{const [created]=await Product.create([input],{session});await recordMovement(created._id,created.stock,{actor:req.user._id,reason:'initial inventory'},session);return created;});
  res.status(201).json({ success: true, product });
}));

router.put('/products/:id', validate(productSchema), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Product not found');
  const { expectedStock,expectedRevision, ...input } = req.body;
  if(expectedRevision===undefined)throw new HttpError(400,'Refresh the product before editing.');
  if (expectedStock === undefined) throw new HttpError(400,'Refresh the product before editing stock.');
  const product=await transaction(async session=>{const updated=await Product.findOneAndUpdate({_id:req.params.id,stock:expectedStock,...revisionFilter(expectedRevision)},{$set:input,$inc:{revision:1}},{new:true,runValidators:true,session});if(!updated)throw new HttpError(409,'Product or stock changed; refresh and try again.');await recordMovement(updated._id,updated.stock-expectedStock,{actor:req.user._id,reason:'admin stock adjustment'},session);return updated;});
  res.json({ success: true, product });
}));

// Quick toggles from the product table (stock, hide/show)
router.patch('/products/:id', validate(z.object({
  expectedStock: z.coerce.number().int().min(0).optional(),expectedRevision:z.number().int().nonnegative(),
  stock: z.coerce.number().int().min(0).optional(), isActive: z.boolean().optional(),
  price: z.coerce.number().min(1).max(10000000).refine(v=>Math.abs(v*100-Math.round(v*100))<1e-6,'Use at most two decimal places').optional(),
})), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Product not found');
  const { expectedStock,expectedRevision, ...input } = req.body;
  if (input.stock !== undefined && expectedStock === undefined) throw new HttpError(400,'Refresh product before adjusting stock.');
  const product=await transaction(async session=>{const updated=await Product.findOneAndUpdate({_id:req.params.id,...revisionFilter(expectedRevision),...(input.stock!==undefined?{stock:expectedStock}:{})},{$set:input,$inc:{revision:1}},{new:true,runValidators:true,session});if(!updated)throw new HttpError(409,'Product or stock changed; refresh and try again.');if(input.stock!==undefined)await recordMovement(updated._id,updated.stock-expectedStock,{actor:req.user._id,reason:'admin stock adjustment'},session);return updated;});
  res.json({ success: true, product });
}));

router.delete('/products/:id', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Product not found');
  const rev=Number(req.query.expectedRevision);if(req.query.expectedRevision===undefined||!Number.isSafeInteger(rev)||rev<0)throw new HttpError(400,'Refresh product before archiving.');
  const product = await Product.findOneAndUpdate({_id:req.params.id,...revisionFilter(rev)},{$set:{isActive:false},$inc:{revision:1}});
  if(!product) throw new HttpError(409,'Product changed or was removed; refresh before archiving.');
  res.json({ success:true,message:'Product archived (inventory history retained)' });
}));

/* ---------- Image upload (Cloudinary) ---------- */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024, files: 3 },
  fileFilter: (req, file, cb) => cb(/^image\/(jpe?g|png|webp)$/.test(file.mimetype) ? null : new Error('Only JPG, PNG or WebP images'), /^image\/(jpe?g|png|webp)$/.test(file.mimetype)),
});

router.post('/upload', (req, res, next) => {
  if (!config.cloudinaryEnabled) {
    return res.status(400).json({ success: false, message: 'Image upload is not set up. Add Cloudinary keys, or paste an image link instead.' });
  }
  next();
}, upload.array('images', 3), asyncHandler(async (req, res) => {
  for (const file of req.files||[]) {
    try{validateImage(file);}catch(error){throw new HttpError(400,error.message);}
  }
  cloudinary.config({ cloud_name: config.cloudinary.cloudName, api_key: config.cloudinary.apiKey, api_secret: config.cloudinary.apiSecret, secure: true });
  const uploaded=[];
  try{
    for(const f of req.files||[]){
      const result=await new Promise((resolve,reject)=>{
        cloudinary.uploader.upload_stream({resource_type:'image',folder:'jewellery-store',unique_filename:true,overwrite:false,
          transformation:[{width:1200,height:1200,crop:'limit',quality:'auto',fetch_format:'auto'}]},
          (err,value)=>err?reject(err):resolve(value)).end(f.buffer);
      });
      uploaded.push(result);
    }
  }catch(error){
    // Only assets created by this particular failed batch are eligible for cleanup.
    const cleanup=await Promise.allSettled(uploaded.map(asset=>cloudinary.uploader.destroy(asset.public_id,{resource_type:'image'})));
    if(cleanup.some(r=>r.status==='rejected'))console.error('Upload cleanup requires reconciliation',uploaded.map(a=>a.public_id));
    throw new HttpError(502,'Image upload failed; retry after checking the upload list.');
  }
  const urls=uploaded.map(a=>a.secure_url);
  res.json({ success: true, urls });
}));

module.exports = router;
