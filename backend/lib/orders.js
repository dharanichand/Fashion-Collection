const mongoose = require('mongoose');
const Product = require('../models/Product');
const Order = require('../models/Order');
const { config } = require('../config/env');
const { getRazorpay } = require('./razorpay');

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

// Re-prices the cart from the database. Never trusts prices/shipping sent by the browser.
async function priceCart(rawItems, paymentMethod) {
  if (!Array.isArray(rawItems) || !rawItems.length) throw new HttpError(400, 'Your cart is empty');
  if (rawItems.length > 30) throw new HttpError(400, 'Too many items in one order');

  const merged = new Map();
  for (const it of rawItems) {
    const id = String(it?.productId || '');
    const qty = Number(it?.quantity);
    if (!mongoose.isValidObjectId(id) || !Number.isInteger(qty) || qty < 1 || qty > 10) {
      throw new HttpError(400, 'Invalid item in cart');
    }
    merged.set(id, Math.min(10, (merged.get(id) || 0) + qty));
  }

  const products = await Product.find({ _id: { $in: [...merged.keys()] }, isActive: { $ne: false } });
  const byId = new Map(products.map((p) => [p._id.toString(), p]));

  let subtotal = 0;
  const items = [];
  for (const [id, quantity] of merged) {
    const p = byId.get(id);
    if (!p) throw new HttpError(404, 'An item in your cart is no longer available. Please remove it and try again.');
    if (p.stock < quantity) {
      throw new HttpError(400, p.stock > 0 ? `Only ${p.stock} left of "${p.name}"` : `"${p.name}" is out of stock`);
    }
    subtotal += p.price * quantity;
    items.push({ product: p._id, name: p.name, sku: p.sku, price: p.price, quantity, image: p.images?.[0]?.url });
  }

  const shippingCharge = subtotal >= config.shipping.freeAbove ? 0 : config.shipping.charge;
  const codFee = paymentMethod === 'cod' ? config.cod.fee : 0;
  const totalAmount = subtotal + shippingCharge + codFee;

  if (paymentMethod === 'cod') {
    if (!config.cod.enabled) throw new HttpError(400, 'Cash on Delivery is not available right now');
    if (totalAmount > config.cod.maxAmount) {
      throw new HttpError(400, `Cash on Delivery is available only up to ₹${config.cod.maxAmount}. Please pay online.`);
    }
  }
  return { items, subtotal, shippingCharge, codFee, totalAmount };
}

// Conditionally decrement each item and compensate if a later item conflicts.
// Cross-document atomicity under process failure requires a database transaction.
async function deductStock(items) {
  const done = [];
  for (const it of items) {
    const res = await Product.updateOne(
      { _id: it.product, stock: { $gte: it.quantity } },
      { $inc: { stock: -it.quantity } }
    );
    if (res.modifiedCount !== 1) {
      await restoreItems(done);
      return false;
    }
    done.push(it);
  }
  return true;
}

async function restoreItems(items) {
  for (const it of items) await Product.updateOne({ _id: it.product }, { $inc: { stock: it.quantity } });
}

async function createOrderDoc(data, attempt = 0) {
  try {
    return await Order.create(data);
  } catch (e) {
    if (e.code === 11000 && e.keyPattern?.orderNumber && attempt < 5) {
      delete data.orderNumber;
      return createOrderDoc(data, attempt + 1);
    }
    throw e;
  }
}

// Called by BOTH the browser verify call and the Razorpay webhook. Safe to run twice.
async function finalizePaidOrder(order, { paymentId, signature } = {}) {
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, 'paymentInfo.status': { $nin: ['paid', 'refund_pending', 'refunded'] } },
    {
      $set: {
        'paymentInfo.status': 'paid',
        'paymentInfo.razorpayPaymentId': paymentId,
        'paymentInfo.razorpaySignature': signature,
        'paymentInfo.paidAt': new Date(),
      },
    },
    { new: true }
  );
  if (!claimed) return Order.findById(order._id); // already processed by the other path

  const ok = claimed.stockDeducted ? true : await deductStock(claimed.items);
  claimed.stockDeducted = ok || claimed.stockDeducted;
  claimed.orderStatus = 'confirmed';
  claimed.statusHistory.push({ status: 'confirmed', note: 'Payment received' });
  if (!ok) {
    claimed.adminNotes = '⚠️ PAID BUT ITEM WENT OUT OF STOCK. Contact the customer or refund this order.';
  }
  await claimed.save();
  return claimed;
}

async function cancelOrder(order, { reason, by }) {
  if (order.orderStatus === 'cancelled') return order;
  if (order.stockDeducted) await restoreItems(order.items);
  order.stockDeducted = false;
  order.orderStatus = 'cancelled';
  order.cancelledAt = new Date();
  order.cancelReason = reason;
  order.statusHistory.push({ status: 'cancelled', note: `${by}: ${reason || 'no reason given'}` });

  if (order.paymentMethod === 'razorpay' && order.paymentInfo.status === 'paid') {
    order.paymentInfo.status = 'refund_pending';
    try {
      const rz = getRazorpay();
      if (rz && order.paymentInfo.razorpayPaymentId) {
        const refund = await rz.payments.refund(order.paymentInfo.razorpayPaymentId, {
          amount: Math.round(order.totalAmount * 100),
          notes: { order: order.orderNumber },
        });
        order.paymentInfo.status = 'refunded';
        order.paymentInfo.refundId = refund.id;
      }
    } catch (e) {
      console.error('Auto-refund failed for', order.orderNumber, e?.error?.description || e.message);
      order.adminNotes = `${order.adminNotes ? order.adminNotes + '\n' : ''}⚠️ Auto-refund failed. Refund manually in the Razorpay dashboard.`;
    }
  }
  await order.save();
  return order;
}

module.exports = { HttpError, priceCart, deductStock, restoreItems, createOrderDoc, finalizePaidOrder, cancelOrder };
