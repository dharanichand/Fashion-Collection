const Razorpay = require('razorpay');
const { config } = require('../config/env');

let instance;
const getRazorpay = () => {
  if (!config.razorpayEnabled) return null;
  if (!instance) instance = new Razorpay({ key_id: config.razorpay.keyId, key_secret: config.razorpay.keySecret });
  return instance;
};

const razorpayErrorMessage = (e) =>
  e?.error?.description || e?.error?.reason || e?.message || 'Payment gateway error';

module.exports = { getRazorpay, razorpayErrorMessage };
