const mongoose = require('mongoose');

const ORDER_STATUSES = ['placed', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];

const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, unique: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  items: [{
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: String,
    sku: String,
    price: Number,
    quantity: { type: Number, required: true, min: 1 },
    image: String,
  }],
  shippingAddress: {
    name: { type: String, required: true },
    phone: { type: String, required: true },
    street: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pincode: { type: String, required: true },
  },
  customerEmail: String,
  checkoutKey: String,
  checkoutFingerprint: String,
  providerInit: { type: String, enum: ['creating', 'ready', 'uncertain'] },
  demoExpiresAt: Date,

  paymentMethod: { type: String, enum: ['razorpay', 'cod'], required: true },
  paymentInfo: {
    razorpayOrderId: { type: String, index: true, sparse: true },
    razorpayPaymentId: { type: String, unique: true, sparse: true },
    razorpaySignature: String,
    status: { type: String, enum: ['pending', 'paid', 'failed', 'refund_pending', 'refunded'], default: 'pending' },
    paidAt: Date,
    refundId: String,
    refundStartedAt: Date,
  },
  stockDeducted: { type: Boolean, default: false },

  subtotal: { type: Number, required: true },
  shippingCharge: { type: Number, default: 0 },
  codFee: { type: Number, default: 0 },
  totalAmount: { type: Number, required: true },

  orderStatus: { type: String, enum: ORDER_STATUSES, default: 'placed', index: true },
  statusHistory: [{ status: String, note: String, at: { type: Date, default: Date.now } }],
  courier: String,
  trackingNumber: String,
  notes: String,        // customer note
  adminNotes: String,   // private note for the shop owner
  cancelledAt: Date,
  cancelReason: String,
}, { timestamps: true });

orderSchema.index({ demoExpiresAt: 1 }, { expireAfterSeconds: 0 });
orderSchema.index({ 'paymentInfo.razorpayOrderId': 1 }, { unique: true, name: 'provider_order_unique', partialFilterExpression: { 'paymentInfo.razorpayOrderId': { $type:'string' } } });
orderSchema.index({ user: 1, checkoutKey: 1 }, { unique: true, partialFilterExpression: { checkoutKey: { $type: 'string' } } });
orderSchema.index({ user: 1, createdAt: -1, _id: -1 });
orderSchema.index({createdAt:-1,_id:-1});
orderSchema.index({orderStatus:1,createdAt:-1,_id:-1});

orderSchema.pre('validate', async function () {
  if (this.orderNumber) return;
  // FC-YYMMDD-XXXX, retried on the (very rare) collision by the unique index
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rand = require('node:crypto').randomBytes(7).toString('hex').toUpperCase();
  this.orderNumber = `FC-${ymd}-${rand}`;
});

orderSchema.statics.STATUSES = ORDER_STATUSES;
module.exports = mongoose.model('Order', orderSchema);
