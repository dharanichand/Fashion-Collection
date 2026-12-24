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
  demoExpiresAt: Date,

  paymentMethod: { type: String, enum: ['razorpay', 'cod'], required: true },
  paymentInfo: {
    razorpayOrderId: { type: String, index: true, sparse: true },
    razorpayPaymentId: String,
    razorpaySignature: String,
    status: { type: String, enum: ['pending', 'paid', 'failed', 'refund_pending', 'refunded'], default: 'pending' },
    paidAt: Date,
    refundId: String,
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

orderSchema.pre('validate', async function (next) {
  if (this.orderNumber) return next();
  // FC-YYMMDD-XXXX, retried on the (very rare) collision by the unique index
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  this.orderNumber = `FC-${ymd}-${rand}`;
  next();
});

orderSchema.statics.STATUSES = ORDER_STATUSES;
module.exports = mongoose.model('Order', orderSchema);
