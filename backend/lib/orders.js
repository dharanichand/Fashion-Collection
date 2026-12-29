const mongoose = require('mongoose');
const Product = require('../models/Product');
const Order = require('../models/Order');
const StockMovement=require('../models/StockMovement');
const { config } = require('../config/env');
const { getRazorpay,withProviderDeadline } = require('./razorpay');

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

// Re-prices the cart from the database. Never trusts prices/shipping sent by the browser.
async function priceCart(rawItems, paymentMethod, session) {
  if (!Array.isArray(rawItems) || !rawItems.length) throw new HttpError(400, 'Your cart is empty');
  if (rawItems.length > 30) throw new HttpError(400, 'Too many items in one order');

  const merged = new Map();
  for (const it of rawItems) {
    const id = String(it?.productId || '');
    const qty = Number(it?.quantity);
    if (!mongoose.isValidObjectId(id) || !Number.isInteger(qty) || qty < 1 || qty > 10) {
      throw new HttpError(400, 'Invalid item in cart');
    }
    const combined = (merged.get(id) || 0) + qty;
    if (combined > 10) throw new HttpError(400, 'Maximum 10 units per product');
    merged.set(id, combined);
  }

  const lookup = Product.find({ _id: { $in: [...merged.keys()] }, isActive: { $ne: false } });
  const products = await (session ? lookup.session(session) : lookup);
  const byId = new Map(products.map((p) => [p._id.toString(), p]));

  let subtotal = 0;
  const items = [];
  for (const [id, quantity] of merged) {
    const p = byId.get(id);
    if (!p) throw new HttpError(404, 'An item in your cart is no longer available. Please remove it and try again.');
    if (p.stock < quantity) {
      throw new HttpError(400, p.stock > 0 ? `Only ${p.stock} left of "${p.name}"` : `"${p.name}" is out of stock`);
    }
    subtotal += Math.round(p.price * 100) * quantity;
    items.push({ product: p._id, name: p.name, sku: p.sku, price: p.price, quantity, image: p.images?.[0]?.url });
  }

  const shippingPaise = subtotal >= Math.round(config.shipping.freeAbove * 100) ? 0 : Math.round(config.shipping.charge * 100);
  const codPaise = paymentMethod === 'cod' ? Math.round(config.cod.fee * 100) : 0;
  const totalAmount = (subtotal + shippingPaise + codPaise) / 100;
  subtotal /= 100;
  const shippingCharge = shippingPaise / 100, codFee = codPaise / 100;

  if (paymentMethod === 'cod') {
    if (!config.cod.enabled) throw new HttpError(400, 'Cash on Delivery is not available right now');
    if (totalAmount > config.cod.maxAmount) {
      throw new HttpError(400, `Cash on Delivery is available only up to ₹${config.cod.maxAmount}. Please pay online.`);
    }
  }
  return { items, subtotal, shippingCharge, codFee, totalAmount };
}

// All non-demo stock mutations run in an Atlas/replica-set transaction.
async function transaction(operation) {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => operation(session));
  } catch (error) {
    if (error.code === 20) throw new HttpError(503, 'Inventory operations require a MongoDB replica set.');
    throw error;
  } finally { await session.endSession(); }
}
async function recordMovement(product,delta,context,session){
  if(delta!==0)await StockMovement.create([{product,delta,...context}],{session});
}
async function deductStock(items, session,context={reason:'checkout reservation'}) {
  if (!session) throw new Error('Inventory deduction requires a transaction');
  for (const it of items) {
    const res = await Product.updateOne(
      { _id: it.product, isActive: { $ne: false }, stock: { $gte: it.quantity } },
      { $inc: { stock: -it.quantity,revision:1 } }, { session }
    );
    if (res.modifiedCount !== 1) throw new HttpError(409, 'An item just sold out. Please review your cart.');
    await recordMovement(it.product,-it.quantity,context,session);
  }
  return true;
}
async function restoreItems(items, session,context={reason:'cancellation'}) {
  if (!session) throw new Error('Inventory restoration requires a transaction');
  for (const it of items) {
    const result = await Product.updateOne({ _id: it.product }, { $inc: { stock: it.quantity,revision:1 } }, { session });
    if (result.matchedCount !== 1) throw new HttpError(409, 'The order contains a missing inventory record; contact support.');
    await recordMovement(it.product,it.quantity,context,session);
  }
}
async function createOrderDoc(data, attempt = 0, session) {
  // An order-number collision inside a transaction aborts it rather than retrying a failed transaction.
  try {
    return session ? (await Order.create([data], { session }))[0] : await Order.create(data);
  } catch (error) {
    if (!session && error.code === 11000 && error.keyPattern?.orderNumber && attempt < 5) {
      delete data.orderNumber;
      return createOrderDoc(data, attempt + 1);
    }
    throw error;
  }
}
function customerOrder(order) {
 const o=order.toObject?order.toObject():order;
 const allowed=['_id','orderNumber','shippingAddress','paymentMethod','subtotal','shippingCharge','codFee','totalAmount','orderStatus','courier','trackingNumber','notes','createdAt','updatedAt','cancelledAt','demoExpiresAt'];
 const out=Object.fromEntries(allowed.filter(k=>o[k]!==undefined).map(k=>[k,o[k]]));
 out.items=(o.items||[]).map(i=>Object.fromEntries(['_id','product','name','sku','price','quantity','image'].filter(k=>i[k]!==undefined).map(k=>[k,i[k]])));
 out.paymentInfo={status:o.paymentInfo?.status,...(o.paymentInfo?.paidAt?{paidAt:o.paymentInfo.paidAt}:{})};
 out.statusHistory=(o.statusHistory||[]).map(h=>({status:h.status,at:h.at}));
 return out;
}
async function confirmCapturedPayment(order, paymentId, rz=getRazorpay()) {
  if (!rz || !paymentId) throw new HttpError(503, 'Payment verification is unavailable');
  const payment = await withProviderDeadline(()=>rz.payments.fetch(paymentId));
  if (payment.id !== paymentId || payment.order_id !== order.paymentInfo.razorpayOrderId ||
      payment.status !== 'captured' || payment.currency !== 'INR' ||
      payment.amount !== Math.round(order.totalAmount * 100)) {
    throw new HttpError(409, 'Payment is not captured for this order and amount yet.');
  }
  return payment;
}
function verifiedRefund(order, refund) {
  return !!refund && typeof refund.id==='string' && /^[A-Za-z0-9_-]{1,128}$/.test(refund.id) &&
    refund.payment_id===order.paymentInfo.razorpayPaymentId && refund.currency==='INR' &&
    refund.amount===Math.round(order.totalAmount*100) &&
    (refund.receipt===order.orderNumber||refund.notes?.order===order.orderNumber) &&
    ['processed','pending'].includes(refund.status);
}
// Never repeat an ambiguous provider refund request automatically. A manual
// reconciliation is required if the request failed after being transmitted.
async function startRefund(order, rz=getRazorpay()) {
  if (!rz) return order;
  const claim = await Order.findOneAndUpdate({ _id: order._id,
    'paymentInfo.status': 'refund_pending', 'paymentInfo.refundStartedAt': { $exists: false },
    'paymentInfo.razorpayPaymentId': { $exists: true } },
    { $set: { 'paymentInfo.refundStartedAt': new Date() } }, { new: true });
  if (!claim) return Order.findById(order._id);
  try {
    const refund = await withProviderDeadline(()=>rz.payments.refund(claim.paymentInfo.razorpayPaymentId, {
      amount: Math.round(claim.totalAmount * 100), notes: { order: claim.orderNumber },
      receipt: claim.orderNumber
    }));
    // A successful HTTP response is not proof that the correct payment/amount was refunded.
    if(!verifiedRefund(claim,refund))throw new Error('Provider refund response did not match local order');
    await Order.updateOne({ _id: claim._id, 'paymentInfo.status': 'refund_pending',
      $or:[{'paymentInfo.refundId':refund.id},{'paymentInfo.refundId':{$exists:false}}] }, {
      $set: { 'paymentInfo.refundId': refund.id,
        ...(refund.status === 'processed' ? { 'paymentInfo.status': 'refunded' } : {}) }
    });
  } catch (e) {
    console.error('Refund needs reconciliation', claim.orderNumber, e.name);
    await Order.updateOne({ _id: claim._id,'paymentInfo.status':'refund_pending' }, { $set: { adminNotes: 'Refund request outcome uncertain. Reconcile in payment-provider dashboard before retrying.' } });
  }
  return Order.findById(order._id);
}
async function finalizePaidOrder(order, { paymentId, signature, provider } = {}) {
  await confirmCapturedPayment(order, paymentId,provider);
  const done = await transaction(async session => {
    const current = await Order.findById(order._id).session(session);
    if (!current) throw new HttpError(404, 'Order not found');
    if (['paid','refund_pending','refunded'].includes(current.paymentInfo.status)) {if(current.paymentInfo.razorpayPaymentId!==paymentId)throw new HttpError(409,'Different captured payment requires manual reconciliation');return current;}
    current.paymentInfo.razorpayPaymentId = paymentId;
    current.paymentInfo.razorpaySignature = signature;
    current.paymentInfo.paidAt = new Date();
    if (current.orderStatus === 'cancelled' || !current.stockDeducted) {
      current.orderStatus = 'cancelled';
      current.paymentInfo.status = 'refund_pending';
      current.adminNotes = 'Captured payment for cancelled or unreserved order. Refund required.';
    } else {
      current.paymentInfo.status = 'paid';
      current.orderStatus = 'confirmed';
      current.statusHistory.push({ status: 'confirmed', note: 'Captured payment verified' });
    }
    await current.save({ session });
    return current;
  });
  return done.paymentInfo.status === 'refund_pending' ? startRefund(done,provider) : done;
}
async function cancelOrder(order, { reason, by }) {
  if (config.portfolioDemo) {
    const changed = await Order.findOneAndUpdate({ _id: order._id, orderStatus: { $in: ['placed','confirmed'] } },
      { $set: { orderStatus: 'cancelled', stockDeducted: false, cancelledAt: new Date(), cancelReason: reason },
        $push: { statusHistory: { status: 'cancelled', note: 'Demo cancellation' } } }, { new: true });
    return changed || Order.findById(order._id);
  }
  const done = await transaction(async session => {
    const current = await Order.findById(order._id).session(session);
    if (!current) throw new HttpError(404, 'Order not found');
    if (current.orderStatus === 'cancelled') return current;
    const allowed = by === 'Customer' ? ['placed', 'confirmed'] : ['placed', 'confirmed', 'processing'];
    if (!allowed.includes(current.orderStatus)) throw new HttpError(409, 'Shipped or delivered orders require a separate returns process.');
    if (current.paymentMethod === 'cod' && current.paymentInfo.status === 'paid') throw new HttpError(409, 'Paid COD order requires manual returns/reconciliation.');
    if (current.stockDeducted) await restoreItems(current.items, session,{actor:current.user,reason:'order cancellation',reference:current.orderNumber});
    current.stockDeducted = false;
    current.orderStatus = 'cancelled';
    current.cancelledAt = new Date();
    current.cancelReason = reason;
    current.statusHistory.push({ status: 'cancelled', note: `${by}: ${reason || 'no reason given'}` });
    if (current.paymentMethod === 'razorpay' && current.paymentInfo.status === 'paid') current.paymentInfo.status = 'refund_pending';
    await current.save({ session });
    return current;
  });
  return done.paymentInfo.status === 'refund_pending' ? startRefund(done) : done;
}
module.exports = { HttpError, priceCart, deductStock, restoreItems, createOrderDoc, finalizePaidOrder, cancelOrder, transaction, customerOrder, startRefund, verifiedRefund, recordMovement };
