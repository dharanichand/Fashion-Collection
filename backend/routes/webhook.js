const express=require('express');
const crypto=require('node:crypto');
const {config}=require('../config/env');
const {extract,persist,processEvent}=require('../lib/paymentEvents');
const router=express.Router();
router.post('/webhook',express.raw({type:'application/json',limit:'100kb'}),async(req,res)=>{
 try{
  if(config.portfolioDemo||!config.razorpayEnabled)return res.status(403).send('Payments disabled');
  const secret=config.razorpay.webhookSecret;if(!secret)return res.status(503).send('Webhook not configured');
  if(!Buffer.isBuffer(req.body))return res.status(400).send('Invalid request');
  const signature=String(req.get('x-razorpay-signature')||'');
  const expected=crypto.createHmac('sha256',secret).update(req.body).digest('hex');
  const a=Buffer.from(expected),b=Buffer.from(signature);
  if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return res.status(400).send('Bad signature');
  let payload;try{payload=JSON.parse(req.body.toString('utf8'))}catch{return res.status(400).send('Invalid JSON')}
  const data=extract(payload,req.body);
  if(data){const event=await persist(data);await processEvent(event)}
  // Unmatched but verified events remain durable for a bounded background retry.
  res.json({received:true});
 }catch(error){console.error('Webhook processing failed',error.name);res.status(500).send('error')}
});
module.exports=router;
