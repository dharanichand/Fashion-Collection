const express = require('express');
const crypto = require('crypto');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const { protect } = require('../middleware/auth');
const { config } = require('../config/env');
const asyncHandler = require('../lib/asyncHandler');
const { validate, z, phone, pincode } = require('../lib/validate');
const { getRazorpay, razorpayErrorMessage } = require('../lib/razorpay');
const { HttpError, priceCart, deductStock, createOrderDoc, finalizePaidOrder, cancelOrder } = require('../lib/orders');

const router = express.Router();
router.use(protect);

const checkoutSchema = z.object({
  items: z.array(z.object({ productId: z.string(), quantity: z.coerce.number() })).min(1).max(30),
  paymentMethod: z.enum(['razorpay', 'cod']),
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

// Totals preview (same maths as checkout) so the UI never has to guess.
router.post('/quote', validate(z.object({
  items: z.array(z.object({ productId: z.string(), quantity: z.coerce.number() })).min(1).max(30),
  paymentMethod: z.enum(['razorpay', 'cod']).default('razorpay'),
})), asyncHandler(async (req, res) => {
  const { items, ...totals } = await priceCart(req.body.items, req.body.paymentMethod);
  res.json({ success: true, ...totals });
}));

router.post('/checkout', validate(checkoutSchema), asyncHandler(async (req, res) => {
  const { paymentMethod, shippingAddress, notes } = req.body;
  const priced = await priceCart(req.body.items, paymentMethod);

  const base = {
    user: req.user._id, customerEmail: req.user.email,
    items: priced.items, shippingAddress, notes,
    subtotal: priced.subtotal, shippingCharge: priced.shippingCharge,
    codFee: priced.codFee, totalAmount: priced.totalAmount, paymentMethod,
  };

  if (paymentMethod === 'cod') {
    if (!(await deductStock(priced.items))) throw new HttpError(409, 'Sorry, an item just sold out. Please review your cart.');
    const order = await createOrderDoc({
      ...base, stockDeducted: true, orderStatus: 'placed',
      statusHistory: [{ status: 'placed', note: 'Cash on Delivery order' }],
      paymentInfo: { status: 'pending' },
    });
    return res.status(201).json({ success: true, order });
  }

  // Online payment
  const rz = getRazorpay();
  if (!rz) throw new HttpError(400, 'Online payment is not set up yet. Please choose Cash on Delivery or contact the store.');
  let rzOrder;
  try {
    rzOrder = await rz.orders.create({
      amount: Math.round(priced.totalAmount * 100), currency: 'INR',
      receipt: `rcpt_${Date.now()}`, notes: { userId: req.user._id.toString() },
    });
  } catch (e) {
    console.error('Razorpay order error:', razorpayErrorMessage(e));
    throw new HttpError(502, razorpayErrorMessage(e));
  }
  const order = await createOrderDoc({
    ...base, orderStatus: 'placed',
    statusHistory: [{ status: 'placed', note: 'Awaiting online payment' }],
    paymentInfo: { razorpayOrderId: rzOrder.id, status: 'pending' },
  });
  res.status(201).json({
    success: true, order,
    razorpay: { keyId: config.razorpay.keyId, orderId: rzOrder.id, amount: rzOrder.amount, currency: 'INR' },
  });
}));

router.post('/verify', validate(z.object({
  orderId: z.string(), razorpayOrderId: z.string(), razorpayPaymentId: z.string(), razorpaySignature: z.string(),
})), asyncHandler(async (req, res) => {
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
  res.json({ success: true, order: done });
}));

const visible = { $nor: [{ paymentMethod: 'razorpay', 'paymentInfo.status': 'pending' }] };

router.get('/mine', asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.user._id, ...visible }).sort({ createdAt: -1 }).limit(100).lean();
  res.json({ success: true, orders });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Order not found');
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id }).lean();
  if (!order) throw new HttpError(404, 'Order not found');
  res.json({ success: true, order });
}));

router.post('/:id/cancel', validate(z.object({ reason: z.string().trim().max(300).optional() })), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Order not found');
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw new HttpError(404, 'Order not found');
  if (!['placed', 'confirmed'].includes(order.orderStatus)) {
    throw new HttpError(400, 'This order can no longer be cancelled online. Please contact the store.');
  }
  const done = await cancelOrder(order, { reason: req.body.reason, by: 'Customer' });
  res.json({ success: true, order: done });
}));

module.exports = router;
