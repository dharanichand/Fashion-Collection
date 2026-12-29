const express = require('express');
const crypto = require('crypto');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const { protect } = require('../middleware/auth');
const { config } = require('../config/env');
const {serviceablePincode}=require('../config/liveStore');
const asyncHandler = require('../lib/asyncHandler');
const { validate, z, phone, pincode } = require('../lib/validate');
const { getRazorpay, razorpayErrorMessage,withProviderDeadline } = require('../lib/razorpay');
const { HttpError, priceCart, deductStock, createOrderDoc, finalizePaidOrder, cancelOrder, transaction, customerOrder } = require('../lib/orders');

const router = express.Router();
router.use(protect);

const deliverySchema = z.object({
  shippingAddress: z.object({
    name: z.string().trim().min(2, 'Enter full name').max(80),
    phone,
    street: z.string().trim().min(5, 'Enter your full address').max(250),
    city: z.string().trim().min(2).max(80),
    state: z.string().trim().min(2).max(80),
    pincode,
  }),
  notes: z.string().trim().max(500).optional(),
});
const checkoutSchema = z.object({
  items: z.array(z.object({ productId: z.string(), quantity: z.coerce.number() })).min(1).max(30),
  paymentMethod: z.enum(['razorpay', 'cod']),
  checkoutKey: z.string().uuid().optional(),
  expectedTotal: z.number().finite().nonnegative().optional(),
}).merge(config.portfolioDemo ? z.object({}) : deliverySchema);
const demoAddress = Object.freeze({ name: 'Demo Shopper', phone: '0000000000', street: 'Fictional sample address', city: 'Demo City', state: 'Andhra Pradesh', pincode: '000000' });

// Totals preview (same maths as checkout) so the UI never has to guess.
router.post('/quote', validate(z.object({
  items: z.array(z.object({ productId: z.string(), quantity: z.coerce.number() })).min(1).max(30),
  paymentMethod: z.enum(['razorpay', 'cod']).default('razorpay'),
})), asyncHandler(async (req, res) => {
  if (config.portfolioDemo && req.body.paymentMethod !== 'cod') throw new HttpError(400, 'Choose simulated Cash on Delivery.');
  const { items, ...totals } = await priceCart(req.body.items, req.body.paymentMethod);
  res.json({ success: true, ...totals });
}));

router.post('/checkout', validate(checkoutSchema), asyncHandler(async (req, res) => {
  const { paymentMethod, checkoutKey, expectedTotal } = req.body;
  if (config.portfolioDemo && paymentMethod !== 'cod') throw new HttpError(400, 'Only simulated Cash on Delivery is available.');
  if (!config.portfolioDemo && (!checkoutKey || expectedTotal === undefined)) throw new HttpError(400, 'Re-quote the cart and provide a checkout key.');
  const shippingAddress = config.portfolioDemo ? demoAddress : req.body.shippingAddress;
  if(!serviceablePincode(config,shippingAddress.pincode))throw new HttpError(400,'Delivery is not available to this pincode.');
  const notes = config.portfolioDemo ? undefined : req.body.notes;
  const fingerprint = crypto.createHash('sha256').update(JSON.stringify({
    items: req.body.items, paymentMethod, expectedTotal, shippingAddress, notes
  })).digest('hex');
  const existingOrder = () => checkoutKey && Order.findOne({ user: req.user._id, checkoutKey });
  const reply = (order, status = 200) => {
    if (order.checkoutFingerprint && order.checkoutFingerprint !== fingerprint) throw new HttpError(409, 'Checkout key was already used for a different cart.');
    if (paymentMethod === 'razorpay') {
      if (['paid','refunded','refund_pending'].includes(order.paymentInfo.status) || order.orderStatus === 'cancelled') return res.status(status).json({ success:true, order:customerOrder(order) });
      if (order.providerInit !== 'ready' || !order.paymentInfo.razorpayOrderId) throw new HttpError(409, 'Payment setup is awaiting reconciliation; contact the store before retrying.');
      return res.status(status).json({ success:true, order:customerOrder(order), razorpay: {
        keyId:config.razorpay.keyId, orderId:order.paymentInfo.razorpayOrderId,
        amount:Math.round(order.totalAmount * 100), currency:'INR' } });
    }
    return res.status(status).json({ success:true, order:customerOrder(order) });
  };
  const previous = await existingOrder();
  if (previous) return reply(previous);
  const rz = paymentMethod === 'razorpay' && getRazorpay();
  if (paymentMethod === 'razorpay' && !rz) throw new HttpError(400, 'Online payment is unavailable.');
  const create = async session => {
    if(session && checkoutKey){const prior=await Order.findOne({user:req.user._id,checkoutKey}).session(session);if(prior)return {order:prior,created:false};}
    const priced = await priceCart(req.body.items, paymentMethod, session);
    if (expectedTotal !== undefined && Math.round(expectedTotal * 100) !== Math.round(priced.totalAmount * 100)) throw new HttpError(409, 'Cart price changed. Refresh the quote and confirm the new total.');
    if (!config.portfolioDemo) await deductStock(priced.items, session,{actor:req.user._id,reason:'checkout reservation',reference:checkoutKey});
    const fresh=await createOrderDoc({
      user: req.user._id, customerEmail:req.user.email, items:priced.items, shippingAddress, notes,
      subtotal:priced.subtotal, shippingCharge:priced.shippingCharge, codFee:priced.codFee,
      totalAmount:priced.totalAmount, paymentMethod,
      ...(checkoutKey ? { checkoutKey, checkoutFingerprint:fingerprint } : {}),
      ...(config.portfolioDemo ? { demoExpiresAt:req.user.demoExpiresAt } : {}),
      ...(paymentMethod === 'razorpay' ? { providerInit:'creating' } : {}),
      stockDeducted:!config.portfolioDemo, orderStatus:'placed',
      statusHistory:[{ status:'placed', note:config.portfolioDemo ? 'Simulated COD; no fulfilment' : paymentMethod === 'cod' ? 'Cash on Delivery order' : 'Awaiting online payment' }],
      paymentInfo:{status:'pending'}
    }, 0, session);
    return {order:fresh,created:true};
  };
  let order;
  try { const result=config.portfolioDemo ? await create() : await transaction(create);order=result.order;if(!result.created)return reply(order); }
  catch (e) {
    if (e.code === 11000 && checkoutKey) {
      order = await existingOrder();
      if (order) return reply(order);
    }
    throw e;
  }
  if (paymentMethod === 'razorpay') {
    try {
      const providerOrder = await withProviderDeadline(()=>rz.orders.create({ amount:Math.round(order.totalAmount * 100),
        currency:'INR', receipt:order.orderNumber,
        notes:{ localOrderId:String(order._id) } }));
      if(!providerOrder||typeof providerOrder.id!=='string'||!/^order_[A-Za-z0-9_-]+$/.test(providerOrder.id)||
        providerOrder.currency!=='INR'||providerOrder.amount!==Math.round(order.totalAmount*100)||providerOrder.receipt!==order.orderNumber||
        providerOrder.status!=='created')throw new Error('Provider order response did not match local order');
      order = await Order.findOneAndUpdate({ _id:order._id, providerInit:'creating' }, {
        $set:{providerInit:'ready','paymentInfo.razorpayOrderId':providerOrder.id}
      }, {new:true});
      if (!order) throw new Error('Payment setup state changed');
    } catch (error) {
      // Do not blindly create a second external order after an ambiguous response.
      await Order.updateOne({ user:req.user._id, checkoutKey, providerInit:'creating' },
        { $set:{providerInit:'uncertain',adminNotes:'Payment setup outcome uncertain. Reconcile provider receipt before retrying or releasing inventory.'} });
      throw new HttpError(503,'Payment setup is uncertain; contact the store before retrying.');
    }
  }
  return reply(order, 201);
}));

router.post('/verify', validate(z.object({
  orderId: z.string(), razorpayOrderId: z.string(), razorpayPaymentId: z.string(), razorpaySignature: z.string(),
})), asyncHandler(async (req, res) => {
  if (config.portfolioDemo || !config.razorpayEnabled) throw new HttpError(403, 'Online payment is disabled.');
  const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
  if (!mongoose.isValidObjectId(orderId)) throw new HttpError(404, 'Order not found');
  const order = await Order.findOne({ _id: orderId, user: req.user._id });
  if (!order || order.paymentInfo.razorpayOrderId !== razorpayOrderId) throw new HttpError(404, 'Order not found');

  const expected = crypto.createHmac('sha256', config.razorpay.keySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`).digest('hex');
  const a = Buffer.from(expected), b = Buffer.from(razorpaySignature);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new HttpError(400, 'Payment verification failed. If money was deducted, contact the store with your order number.');
  }
  const done = await finalizePaidOrder(order, { paymentId: razorpayPaymentId, signature: razorpaySignature });
  res.json({ success: true, order: customerOrder(done) });
}));

router.get('/mine', asyncHandler(async (req, res) => {
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit,10) || 25));
  const filter = { user:req.user._id };
  if (req.query.before) {
    if (typeof req.query.before !== 'string' || !mongoose.isValidObjectId(req.query.before)) throw new HttpError(400,'Invalid order cursor');
    const anchor = await Order.findOne({ _id:req.query.before, user:req.user._id }).select('createdAt');
    if (!anchor) throw new HttpError(404,'Order cursor not found');
    filter.$or = [{ createdAt:{ $lt:anchor.createdAt } }, { createdAt:anchor.createdAt, _id:{$lt:anchor._id} }];
  }
  const rows = await Order.find(filter).sort({createdAt:-1,_id:-1}).limit(limit+1).lean();
  res.json({success:true, orders:rows.slice(0,limit).map(customerOrder), nextCursor:rows.length>limit ? rows[limit-1]._id : null });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Order not found');
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id }).select('-adminNotes -paymentInfo.razorpaySignature').lean();
  if (!order) throw new HttpError(404, 'Order not found');
  res.json({ success: true, order: customerOrder(order) });
}));

router.post('/:id/cancel', validate(z.object({ reason: z.string().trim().max(300).optional() })), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Order not found');
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw new HttpError(404, 'Order not found');
  if (!['placed', 'confirmed'].includes(order.orderStatus)) {
    throw new HttpError(400, 'This order can no longer be cancelled online. Please contact the store.');
  }
  const done = await cancelOrder(order, { reason: config.portfolioDemo ? 'Demo cancellation' : req.body.reason, by: 'Customer' });
  res.json({ success: true, order: customerOrder(done) });
}));

module.exports = router;
