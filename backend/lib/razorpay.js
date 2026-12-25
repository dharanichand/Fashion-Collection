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

async function withProviderDeadline(call,ms=15000){
 let timer;
 try{return await Promise.race([Promise.resolve().then(call),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Provider response deadline exceeded')),ms)})])}
 finally{clearTimeout(timer)}
}
module.exports = { getRazorpay, razorpayErrorMessage, withProviderDeadline };
