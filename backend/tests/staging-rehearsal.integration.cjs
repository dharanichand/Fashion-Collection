// ZERO-COST LOCAL REHEARSAL ONLY. Never start a public service from this test.
// All provider results are simulated; real application routes, HMAC checks,
// database transactions and durable event processing remain unchanged.
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const https=require('node:https');
const {MongoMemoryReplSet}=require('mongodb-memory-server');
const mongoose=require('mongoose');
const request=require('supertest');
let mongo,server,api,User,Order,Product,StockMovement,PaymentEvent,Challenge;
let restoreProvider,restoreFetch,restoreHttps,restoreGoogle,restoreHttp;
const mail=[],writes={orders:0,refunds:0};
const providerOrders=new Map(),payments=new Map(),refunds=new Map();
const origin='https://fashion-fixture.test';
const email='shopper@example.test',googleEmail='google@example.test';
const namespace='fashion_store_2026_fixture_staging';
const secret=()=>crypto.randomBytes(32).toString('hex');
const checkoutSecret=secret(),webhookSecret=secret();
const id=prefix=>prefix+'_'+crypto.randomBytes(12).toString('hex');
const sign=(s,v)=>crypto.createHmac('sha256',s).update(v).digest('hex');
const fixtures={name:'Fictional Shopper',email,password:'LocalTestStrong123!'};
const address={name:fixtures.name,phone:'9000000000',street:'Fictional test street',city:'Fictional City',state:'Andhra Pradesh',pincode:'522201'};
let failOrderResponse=false;
function copy(v){return structuredClone(v)}
const provider={
 orders:{create:async input=>{
   writes.orders++;
   const item={id:id('order'),amount:input.amount,currency:input.currency,receipt:input.receipt,status:'created'};
   providerOrders.set(item.id,item);
   if(failOrderResponse){failOrderResponse=false;return {...item,amount:item.amount+1};}
   return copy(item);
 }},
 payments:{
   fetch:async pid=>{assert(payments.has(pid),'Only local fixture payments are allowed');return copy(payments.get(pid));},
   refund:async(pid,input)=>{
     writes.refunds++;
     assert(payments.has(pid),'Only local fixture payments are allowed');
     const item={id:id('rfnd'),payment_id:pid,amount:input.amount,currency:'INR',receipt:input.receipt,status:'pending'};
     refunds.set(item.id,item);return copy(item);
   }
 },
 refunds:{fetch:async rid=>{assert(refunds.has(rid),'Only local fixture refunds are allowed');return copy(refunds.get(rid));}}
};
function event(kind,payment,refund){
 return kind==='refund.processed'?{event:kind,payload:{refund:{entity:{id:refund.id,payment_id:payment.id}}}}:
 {event:kind,payload:{payment:{entity:{id:payment.id,order_id:payment.order_id}},order:{entity:{id:payment.order_id}}}};
}
function captureFor(orderId,status='captured',offset=0){
 const order=providerOrders.get(orderId);assert(order);const p={id:id('pay'),order_id:orderId,currency:'INR',amount:order.amount+offset,status};payments.set(p.id,p);return p;
}
const post=(url,data,token)=>{const r=api.post(url).send(data).set('Origin',origin);if(token)r.set('Authorization','Bearer '+token);return r;};
const webhook=(payload,sig)=>{const body=JSON.stringify(payload);return api.post('/api/payment/webhook').set('Content-Type','application/json').set('X-Razorpay-Signature',sig??sign(webhookSecret,body)).send(body)};
const dbOrder=oid=>Order.findById(oid);
let token,secondToken,product,orderOne;
before(async()=>{
 // Running next to an existing .env is deliberately refused. No ref to a user DB
 // or merchant credential can be inherited by this process.
 for(const dir of [process.cwd(),path.join(__dirname,'..')])assert(!fs.existsSync(path.join(dir,'.env')),'Use a clean checkout without .env');
 for(const k of Object.keys(process.env))if(/^(MONGO(?!MS)|PORTFOLIO_|LIVE_STORE_|FULFILLMENT_|COD_|STORE_|RAZORPAY_|GOOGLE_|CLOUDINARY_|CLIENT_URL|RENDER_|JWT_SECRET|SHIPPING_|FREE_SHIPPING_|RETURN_DAYS)/.test(k))delete process.env[k];
 mongo=await MongoMemoryReplSet.create({binary:{version:'7.0.24'},replSet:{count:1,ip:'127.0.0.1',args:['--nounixsocket','--setParameter','diagnosticDataCollectionEnabled=false']}});
 const mongoUri=mongo.getUri(namespace);assert.match(mongoUri,/^mongodb:\/\/127\.0\.0\.1:\d+\//);
 Object.assign(process.env,{NODE_ENV:'production',PORTFOLIO_DEMO:'false',MONGODB_URI:mongoUri,JWT_SECRET:secret(),
   LIVE_STORE_CONFIRMED:'true',LIVE_STORE_DB_NAME:namespace,FULFILLMENT_CONFIRMED:'true',COD_FULFILLMENT_CONFIRMED:'true',
   STORE_SERVICEABLE_PINCODES:address.pincode,COD_ENABLED:'true',CLIENT_URL:origin,
   STORE_NAME:'Fictional local fixture only',STORE_ADDRESS:'Synthetic test address',STORE_PHONE:address.phone,STORE_EMAIL:'support@fixture.net',
   STORE_MAIL_API_KEY:'fixture_'+secret(),STORE_MAIL_FROM:'sender@fixture.net',
   // Format-only synthetic identifier, generated per test. Not a real/test provider credential.
   // It exercises the unchanged production gate, but the provider factory is replaced *before* importing the app.
   RAZORPAY_KEY_ID:'rzp_live_'+secret(),RAZORPAY_KEY_SECRET:checkoutSecret,RAZORPAY_WEBHOOK_SECRET:webhookSecret,
   GOOGLE_CLIENT_ID:'fictional-client.apps.googleusercontent.com'});
 // Explicitly deny any HTTPS egress after the local database is running. A provider
 // lookup must hit the fixture factory or fail; no accidental SDK traffic.
 const oldReq=https.request,oldGet=https.get;const deny=()=>{throw Error('External HTTPS prohibited in local rehearsal')};
 https.request=deny;https.get=deny;restoreHttps=()=>{https.request=oldReq;https.get=oldGet};
 const oldHttpReq=http.request,oldHttpGet=http.get;
 const wrap=fn=>function(input,...args){const h=typeof input==='string'||input instanceof URL?new URL(input).hostname:(input.hostname||input.host||'localhost');assert(['localhost','127.0.0.1','::1','[::1]'].includes(h),'Nonlocal HTTP prohibited in rehearsal');return fn.call(this,input,...args)};
 http.request=wrap(oldHttpReq);http.get=wrap(oldHttpGet);restoreHttp=()=>{http.request=oldHttpReq;http.get=oldHttpGet};
 const adapter=require('../lib/razorpay'),oldFactory=adapter.getRazorpay;
 adapter.getRazorpay=()=>provider;restoreProvider=()=>{adapter.getRazorpay=oldFactory};
 const previous=global.fetch;
 global.fetch=async(url,opts)=>{
   assert.equal(url,'https://api.brevo.com/v3/smtp/email');
   const data=JSON.parse(opts.body);
   assert.equal(data.to.length,1);assert.equal(data.to[0].email,email);
   const code=data.textContent.match(/[A-Za-z0-9_-]{43}/)[0];
   mail.push({code,subject:data.subject});
   return {ok:true,json:async()=>({messageId:'fixture-accepted-not-delivered'})};
 };
 restoreFetch=()=>{global.fetch=previous};
 const Google=require('google-auth-library').OAuth2Client,oldVerify=Google.prototype.verifyIdToken;
 Google.prototype.verifyIdToken=async({audience})=>{
   assert.equal(audience,process.env.GOOGLE_CLIENT_ID);
   return {getPayload:()=>({sub:'fictional-local-stage-subject',email:googleEmail,email_verified:true,name:'Synthetic Google Shopper'})};
 };
 restoreGoogle=()=>{Google.prototype.verifyIdToken=oldVerify};
 const app=require('../server');await require('../config/db')();
 User=require('../models/User');Order=require('../models/Order');Product=require('../models/Product');StockMovement=require('../models/StockMovement');PaymentEvent=require('../models/PaymentEvent');Challenge=require('../models/AccountMailChallenge');
 await Promise.all([User.init(),Order.init(),Product.init(),StockMovement.init(),PaymentEvent.init(),Challenge.init()]);
 server=http.createServer(app);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));api=request('http://127.0.0.1:'+server.address().port);
 assert.equal(server.address().address,'127.0.0.1');
});
after(async()=>{
 try{if(server)await new Promise(resolve=>server.close(resolve));await mongoose.disconnect();}
 finally{restoreGoogle?.();restoreProvider?.();restoreFetch?.();restoreHttps?.();restoreHttp?.();await mongo?.stop();}
});
test('01 isolated production configuration, email-verified signup and Google claims fixture',async()=>{
 const marker=await mongoose.connection.db.collection('live_store_namespace').findOne({_id:'fashion-live-store-v1'});
 assert.equal(marker.namespace,namespace);
 const h=await api.get('/api/health');assert.equal(h.status,200);
 const config=await api.get('/api/config');assert.equal(config.body.portfolioDemo,false);assert.equal(config.body.accountMailEnabled,true);assert.equal(config.body.razorpayEnabled,true);
 assert.equal((await post('/api/auth/register',fixtures)).status,400);
 assert.equal((await post('/api/auth/request-account-code',{email,purpose:'register'})).status,202);
 assert.equal(mail.length,1);assert.equal((await post('/api/auth/request-account-code',{email,purpose:'register'})).status,202);assert.equal(mail.length,1);
 const reg=await post('/api/auth/register',{...fixtures,accountCode:mail[0].code});assert.equal(reg.status,201,reg.text);token=reg.body.token;assert(token);
 assert((await User.findOne({email})).emailVerifiedAt);assert.equal(await Challenge.countDocuments({email}),0);
 const google=await post('/api/auth/google',{credential:'fixture-idtoken-not-real'});assert.equal(google.status,200,google.text);secondToken=google.body.token;assert(secondToken);
 const again=await post('/api/auth/google',{credential:'fixture-idtoken-not-real'});assert.equal(again.body.user.id,google.body.user.id);
 product=await Product.create({name:'Local fixture ring',sku:id('sku'),category:'rings',description:'Synthetic only',stock:4,price:500});
});
async function quote(t=token){const p=await post('/api/orders/quote',{items:[{productId:product.id,quantity:1}],paymentMethod:'razorpay'},t);assert.equal(p.status,200,p.text);return {items:[{productId:product.id,quantity:1}],paymentMethod:'razorpay',shippingAddress:{...address},checkoutKey:crypto.randomUUID(),expectedTotal:p.body.totalAmount};}
async function place(){const body=await quote();const p=await post('/api/orders/checkout',body,token);assert.equal(p.status,201,p.text);return {body,order:p.body.order,providerId:p.body.razorpay.orderId};}
test('02 checkout pincode/price guard, replay and cross-account authorization',async()=>{
 const q=await quote();assert.equal(q.expectedTotal,579);
 const bad=await post('/api/orders/checkout',{...q,shippingAddress:{...address,pincode:'500001'}},token);assert.equal(bad.status,400);
 const stale=await post('/api/orders/checkout',{...q,expectedTotal:1},token);assert.equal(stale.status,409);
 assert.equal((await Product.findById(product.id)).stock,4);assert.equal(await Order.countDocuments(),0);assert.equal(writes.orders,0);
 const p=await post('/api/orders/checkout',q,token);assert.equal(p.status,201,p.text);assert(p.body.razorpay.orderId);
 const duplicate=await post('/api/orders/checkout',q,token);assert.equal(duplicate.status,200);assert.equal(duplicate.body.order._id,p.body.order._id);
 assert.equal(writes.orders,1);assert.equal((await Product.findById(product.id)).stock,3);
 assert.equal((await api.get('/api/orders/'+p.body.order._id).set('Authorization','Bearer '+secondToken)).status,404);
 orderOne={order:p.body.order,providerId:p.body.razorpay.orderId};
});
test('03 HMAC verification, server-side captured amount check and independent webhook replay',async()=>{
 const {order,providerId}=orderOne;const payment=captureFor(providerId,'captured',1);
 const payload={orderId:order._id,razorpayOrderId:providerId,razorpayPaymentId:payment.id,razorpaySignature:'wrong'};
 assert.equal((await post('/api/orders/verify',payload,token)).status,400);
 payload.razorpaySignature=sign(checkoutSecret,providerId+'|'+payment.id);
 assert.equal((await post('/api/orders/verify',payload,token)).status,409);assert.equal((await dbOrder(order._id)).paymentInfo.status,'pending');
 payment.amount=providerOrders.get(providerId).amount;
 const result=await post('/api/orders/verify',payload,token);assert.equal(result.status,200,result.text);assert.equal(result.body.order.paymentInfo.status,'paid');
 assert.equal((await webhook(event('payment.captured',payment),'fake')).status,400);assert.equal(await PaymentEvent.countDocuments(),0);
 const capture=event('payment.captured',payment);assert.equal((await webhook(capture)).status,200);
 assert.equal((await webhook(capture)).status,200);assert.equal(await PaymentEvent.countDocuments(),1);
 assert.equal((await webhook(event('order.paid',payment))).status,200);assert.equal(await PaymentEvent.countDocuments({status:'done'}),2);
 const found=await dbOrder(order._id);assert.equal(found.statusHistory.filter(i=>i.status==='confirmed').length,1);assert.equal((await Product.findById(product.id)).stock,3);
 orderOne.payment=payment;
});
test('04 paid cancellation refund claim, signed refund and independent duplicate events restore stock once',async()=>{
 const {order,payment}=orderOne;
 const cancel=()=>post('/api/orders/'+order._id+'/cancel',{reason:'Synthetic test cancellation'},token);
 const results=await Promise.all([cancel(),cancel()]);assert(results.some(r=>r.status===200));
 assert.equal(writes.refunds,1);assert.equal((await Product.findById(product.id)).stock,4);
 let o=await dbOrder(order._id);assert.equal(o.orderStatus,'cancelled');assert.equal(o.paymentInfo.status,'refund_pending');
 const refund=refunds.get(o.paymentInfo.refundId);assert(refund);
 refund.status='processed';const message=event('refund.processed',payment,refund);
 assert.equal((await webhook(message)).status,200);assert.equal((await webhook(message)).status,200);
 assert.equal((await webhook({...message,created_at:123456})).status,200);
 o=await dbOrder(order._id);assert.equal(o.paymentInfo.status,'refunded');assert.equal(writes.refunds,1);
 assert.deepEqual((await StockMovement.find({product:product.id}).sort({createdAt:1,_id:1}).lean()).map(i=>i.delta),[-1,1]);
});
test('05 delayed provider capture is durably reconciled and late capture on canceled order is refunded once',async()=>{
 const {order,providerId}=await place();const payment=captureFor(providerId,'authorized');
 const snapshot=event('payment.captured',payment);assert.equal((await webhook(snapshot)).status,200);
 const pending=await PaymentEvent.findOne({paymentId:payment.id});assert.equal(pending.status,'pending');
 assert.equal((await dbOrder(order._id)).paymentInfo.status,'pending');
 assert.equal((await post('/api/orders/'+order._id+'/cancel',{reason:'Synthetic late capture test'},token)).status,200);
 assert.equal((await Product.findById(product.id)).stock,4);
 payment.status='captured';
 const processor=require('../lib/paymentEvents');await processor.reconcile({now:new Date(+pending.nextAt+1000)});
 let o=await dbOrder(order._id);assert.equal(o.orderStatus,'cancelled');assert.equal(o.paymentInfo.status,'refund_pending');
 assert.equal((await PaymentEvent.findById(pending._id)).status,'done');assert.equal(writes.refunds,2);
 const refund=refunds.get(o.paymentInfo.refundId);refund.status='processed';
 assert.equal((await webhook(event('refund.processed',payment,refund))).status,200);
 assert.equal((await webhook(event('order.paid',payment))).status,200);
 o=await dbOrder(order._id);assert.equal(o.paymentInfo.status,'refunded');assert.equal(writes.refunds,2);assert.equal((await Product.findById(product.id)).stock,4);
});
test('06 uncertain provider response remains reserved and retries do not create another provider order',async()=>{
 const q=await quote();const initial=writes.orders;failOrderResponse=true;
 assert.equal((await post('/api/orders/checkout',q,token)).status,503);
 const o=await Order.findOne({checkoutKey:q.checkoutKey});assert.equal(o.providerInit,'uncertain');assert.equal(o.paymentInfo.status,'pending');
 assert.equal((await Product.findById(product.id)).stock,3);
 assert.equal((await post('/api/orders/checkout',q,token)).status,409);assert.equal(writes.orders,initial+1);
});
test('07 one-time email reset invalidates existing session and rejects replay',async()=>{
 assert.equal((await post('/api/auth/request-account-code',{email,purpose:'reset'})).status,202);
 assert.equal(mail.length,2);assert.notEqual(mail[0].code,mail[1].code);
 const reset={email,accountCode:mail[1].code,newPassword:'ReplacementTestStrong123!'};
 const responses=await Promise.all([post('/api/auth/reset-password',reset),post('/api/auth/reset-password',reset)]);
 assert.equal(responses.filter(r=>r.status===200).length,1);
 assert.equal((await api.get('/api/auth/profile').set('Authorization','Bearer '+token)).status,401);
 assert.equal((await post('/api/auth/login',{email,password:fixtures.password})).status,401);
 assert.equal((await post('/api/auth/login',{email,password:reset.newPassword})).status,200);
 assert.equal((await post('/api/auth/reset-password',reset)).status,400);
});
