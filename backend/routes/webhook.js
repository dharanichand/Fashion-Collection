const express = require('express');
const crypto = require('crypto');
const Order = require('../models/Order');
const { config } = require('../config/env');
const { finalizePaidOrder } = require('../lib/orders');

const router = express.Router();

// Razorpay -> server. Marks orders paid even if the customer closes the browser after paying.
// Dashboard: Settings > Webhooks > URL https://YOUR-SITE/api/payment/webhook, events: payment.captured, order.paid
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    const secret = config.razorpay.webhookSecret;
    if (!secret) return res.status(503).send('Webhook not configured');
    const signature = req.headers['x-razorpay-signature'] || '';
    const expected = crypto.createHmac('sha256', secret).update(req.body).digest('hex');
    const a = Buffer.from(expected), b = Buffer.from(String(signature));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.status(400).send('Bad signature');

    const event = JSON.parse(req.body.toString('utf8'));
    if (['payment.captured', 'order.paid'].includes(event.event)) {
      const payment = event.payload?.payment?.entity;
      const rzOrderId = payment?.order_id || event.payload?.order?.entity?.id;
      const order = rzOrderId && await Order.findOne({ 'paymentInfo.razorpayOrderId': rzOrderId });
      if (order) await finalizePaidOrder(order, { paymentId: payment?.id });
    }
    if(event.event==='refund.processed'){
      const refund=event.payload?.refund?.entity;
      if(refund?.id && refund?.payment_id && refund?.status==='processed' && refund?.currency==='INR'){
        const order=await Order.findOne({'paymentInfo.razorpayPaymentId':refund.payment_id,'paymentInfo.refundId':refund.id,'paymentInfo.status':'refund_pending'});
        if(order && refund.amount===Math.round(order.totalAmount*100)){
          await Order.updateOne({_id:order._id,'paymentInfo.status':'refund_pending','paymentInfo.refundId':refund.id},{$set:{'paymentInfo.status':'refunded'}});
        }
      }
    }
    res.json({ received: true });
  } catch (e) {
    console.error('Webhook error:', e.message);
    res.status(500).send('error');
  }
});

module.exports = router;
