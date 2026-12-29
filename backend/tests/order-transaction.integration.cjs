// Local replica-set integration test; no external providers or existing database.
const { test, before, after } = require('node:test');
const assert=require('node:assert/strict');
const { randomUUID }=require('node:crypto');
const { MongoMemoryReplSet }=require('mongodb-memory-server');
const mongoose=require('mongoose');
const request=require('supertest');
let mongo, app, Product, Order, User, StockMovement;
before(async()=>{
  mongo=await MongoMemoryReplSet.create({replSet:{count:1,ip:'127.0.0.1',args:['--nounixsocket','--setParameter','diagnosticDataCollectionEnabled=false']}});
  process.env.MONGODB_URI=mongo.getUri('fashion_transaction_test');
  process.env.JWT_SECRET='only_local_test_random_'+randomUUID();
  process.env.PORTFOLIO_DEMO='false';process.env.NODE_ENV='test';
  for(const k of Object.keys(process.env))if(/^(RAZORPAY_|GOOGLE_CLIENT_ID|CLOUDINARY_)/.test(k))delete process.env[k];
  await mongoose.connect(process.env.MONGODB_URI);
  app=require('../server');Product=require('../models/Product');Order=require('../models/Order');User=require('../models/User');
  StockMovement=require('../models/StockMovement');await Promise.all([Product.init(),Order.init(),User.init(),StockMovement.init(),require('../models/PaymentEvent').init()]);
});
after(async()=>{await mongoose.disconnect();await mongo?.stop();});
const address={name:'Test Shopper',phone:'9000000000',street:'123 Fictional Street',city:'Demo City',state:'Andhra Pradesh',pincode:'522201'};
const auth=token=>({Authorization:'Bearer '+token});
async function shopper(){const r=await request(app).post('/api/auth/register').send({name:'Test Shopper',email:randomUUID()+'@example.test',password:'QA-disposable123'});assert.equal(r.status,201,r.text);return r.body.token;}
async function product(stock=1){return Product.create({name:'Test product',sku:randomUUID(),category:'rings',description:'Synthetic test fixture',stock,price:500});}
async function payload(token,p,key=randomUUID()){const data={items:[{productId:String(p._id),quantity:1}],paymentMethod:'cod'};const q=await request(app).post('/api/orders/quote').set(auth(token)).send(data);assert.equal(q.status,200,q.text);return {...data,shippingAddress:address,checkoutKey:key,expectedTotal:q.body.totalAmount};}
test('same key concurrent checkout deducts once, duplicate cancel restores once',async()=>{
  const t=await shopper(),p=await product(),body=await payload(t,p);
  const create=()=>request(app).post('/api/orders/checkout').set(auth(t)).send(body);
  const [a,b]=await Promise.all([create(),create()]);
  assert.ok([200,201].includes(a.status),a.text);assert.ok([200,201].includes(b.status),b.text);
  assert.equal(a.body.order._id,b.body.order._id);assert.equal((await Product.findById(p._id)).stock,0);
  assert.equal(await Order.countDocuments({'items.product':p._id}),1);
  const cancel=()=>request(app).post('/api/orders/'+a.body.order._id+'/cancel').set(auth(t)).send({});
  await Promise.all([cancel(),cancel()]);
  assert.equal((await Product.findById(p._id)).stock,1);
  assert.equal((await Order.findById(a.body.order._id)).orderStatus,'cancelled');
  assert.deepEqual((await StockMovement.find({product:p._id}).sort({createdAt:1}).lean()).map(m=>m.delta),[-1,1]);
});
test('two buyers for one unit cannot oversell; stale quote refused',async()=>{
 const p=await product(), a=await shopper(),b=await shopper(),pa=await payload(a,p),pb=await payload(b,p);
 const result=await Promise.all([request(app).post('/api/orders/checkout').set(auth(a)).send(pa),request(app).post('/api/orders/checkout').set(auth(b)).send(pb)]);
 assert.equal(result.filter(r=>r.status===201).length,1, result.map(r=>r.text).join(';'));
 assert.equal((await Product.findById(p._id)).stock,0);
 const newer=await product(), q=await payload(a,newer);await Product.updateOne({_id:newer._id},{$set:{price:800}});
 const stale=await request(app).post('/api/orders/checkout').set(auth(a)).send(q);assert.equal(stale.status,409,stale.text);
 assert.equal((await Product.findById(newer._id)).stock,1);
});
test('token logout revocation and account isolation',async()=>{
 const a=await shopper(),b=await shopper(),p=await product(),data=await payload(a,p);
 const placed=await request(app).post('/api/orders/checkout').set(auth(a)).send(data);assert.equal(placed.status,201,placed.text);
 assert.equal((await request(app).get('/api/orders/'+placed.body.order._id).set(auth(b))).status,404);
 const mine=await request(app).get('/api/orders/mine').set(auth(a));assert.equal(mine.body.orders[0]._id,placed.body.order._id);
 assert.equal(mine.body.orders[0].checkoutKey,undefined);
 assert.equal((await request(app).post('/api/auth/logout').set(auth(a)).send({})).status,200);
 assert.equal((await request(app).get('/api/orders/mine').set(auth(a))).status,401);
});

test('HttpOnly cookie session and cross-origin mutation protection',async()=>{const a=request.agent(app);const reg=await a.post('/api/auth/register').send({name:'Cookie tester',email:randomUUID()+'@example.test',password:'Cookie-test123'});assert.equal(reg.status,201,reg.text);assert.match(reg.headers['set-cookie'][0],/HttpOnly/i);assert.match(reg.headers['set-cookie'][0],/SameSite=Strict/i);assert.equal((await a.get('/api/auth/profile')).status,200);assert.equal((await a.post('/api/auth/logout').set('Origin','https://untrusted.example.test').send({})).status,403);assert.equal((await a.post('/api/auth/logout').set('Origin','http://localhost:3000').set('X-FC-Account',reg.body.user.id).send({})).status,200);assert.equal((await a.get('/api/auth/profile')).status,401);});

test('shared browser cookie cannot execute stale tab account requests',async()=>{
 const browser=request.agent(app),origin='http://localhost:3000';
 const first=await browser.post('/api/auth/register').send({name:'Tab A',email:randomUUID()+'@example.test',password:'SyntheticA123!'});
 const second=await browser.post('/api/auth/register').send({name:'Tab B',email:randomUUID()+'@example.test',password:'SyntheticB123!'});
 assert.equal(first.status,201);assert.equal(second.status,201);
 const stale=await browser.get('/api/orders/mine').set('X-FC-Account',first.body.user.id);
 assert.equal(stale.status,409);assert.equal(stale.body.code,'ACCOUNT_CHANGED');
 const logout=await browser.post('/api/auth/logout').set('Origin',origin).set('X-FC-Account',first.body.user.id).send({});
 assert.equal(logout.status,409);
 const profile=await browser.get('/api/auth/profile');assert.equal(profile.body.user.id,second.body.user.id);assert.equal(profile.headers['cache-control'],'no-store');
 assert.equal((await browser.get('/api/orders/mine')).status,409);
 assert.equal((await browser.get('/api/orders/mine').set('X-FC-Account',second.body.user.id)).status,200);
 const staleMutation=await browser.post('/api/orders/checkout').set('Origin',origin).set('X-FC-Account',first.body.user.id).send({});
 assert.equal(staleMutation.status,409);assert.equal(staleMutation.body.code,'ACCOUNT_CHANGED');
});

test('admin revision rejects stale metadata and rejects unsafe image URL',async()=>{
 const admin=await User.create({name:'Synthetic admin',role:'admin',email:randomUUID()+'@example.test',password:'FixtureAdmin123!'});
 const token=require('jsonwebtoken').sign({id:admin._id,v:0},process.env.JWT_SECRET,{algorithm:'HS256'});
 const p=await product(5);
 const first=await request(app).patch('/api/admin/products/'+p.id).set(auth(token)).send({price:550,expectedRevision:0});
 assert.equal(first.status,200,first.text);assert.equal(first.body.product.revision,1);
 const stale=await request(app).patch('/api/admin/products/'+p.id).set(auth(token)).send({price:600,expectedRevision:0});
 assert.equal(stale.status,409,stale.text);assert.equal((await Product.findById(p.id)).price,550);
 const unsafe=await request(app).post('/api/admin/products').set(auth(token)).send({name:'Synthetic new',sku:randomUUID(),category:'rings',description:'Synthetic fixture',price:10,images:[{url:'https://untrusted.example.test/pixel.jpg'}]});
 assert.equal(unsafe.status,400,unsafe.text);
 const safe=await request(app).post('/api/admin/products').set(auth(token)).send({name:'Synthetic new',sku:randomUUID(),category:'rings',description:'Synthetic fixture',price:10,images:[{url:'/catalogue-ring.webp'}]});
 assert.equal(safe.status,201,safe.text);
});
test('durable captured event arrives before local provider link; refund webhook may beat provider response',async()=>{
 const events=require('../lib/paymentEvents'),Event=require('../models/PaymentEvent');
 const user=await User.create({name:'Synthetic gateway fixture',email:randomUUID()+'@example.test',password:'Fixtureonly123!'});
 const oid='order_fake_early',pid='pay_fake_captured',rid='refund_fake_early';
 let order=await Order.create({user:user._id,shippingAddress:address,items:[],subtotal:100,shippingCharge:0,codFee:0,totalAmount:100,paymentMethod:'razorpay',paymentInfo:{status:'pending'},providerInit:'creating',orderStatus:'cancelled',stockDeducted:false});
 const capture=await events.persist({key:'fake-capture-key',type:'payment.captured',orderId:oid,paymentId:pid});
 let refundCalls=0;
 const refundRecord={id:rid,payment_id:pid,status:'processed',currency:'INR',amount:10000,receipt:order.orderNumber};
 const provider={payments:{fetch:async()=>({id:pid,order_id:oid,status:'captured',currency:'INR',amount:10000}),refund:async()=>{
   refundCalls++;
   const early=await events.persist({key:'fake-refund-key',type:'refund.processed',paymentId:pid,refundId:rid});
   assert.equal(await events.processEvent(early,{provider}),true);
   return {...refundRecord,status:'pending'};
 }},refunds:{fetch:async()=>refundRecord}};
 assert.equal(await events.processEvent(capture,{provider}),false);
 const waiting=await Event.findById(capture._id);assert.equal(waiting.status,'pending');
 await Order.updateOne({_id:order._id},{$set:{'paymentInfo.razorpayOrderId':oid,providerInit:'ready'}});
 await events.reconcile({provider,now:new Date(+waiting.nextAt+1000)});
 order=await Order.findById(order._id);assert.equal(order.orderStatus,'cancelled');assert.equal(order.paymentInfo.status,'refunded');assert.equal(order.paymentInfo.refundId,rid);assert.equal(refundCalls,1);
 assert.equal((await Event.findById(capture._id)).status,'done');
 const duplicate=await events.persist({key:'fake-capture-key',type:'payment.captured',orderId:oid,paymentId:pid});
 assert.equal(await events.processEvent(duplicate,{provider}),false);assert.equal(refundCalls,1);
 const dto=require('../lib/orders').customerOrder(order);assert.equal(dto.paymentInfo.razorpayPaymentId,undefined);assert.equal(dto.paymentInfo.refundId,undefined);assert.equal(dto.adminNotes,undefined);
});

test('COD settlement timestamp is idempotent and Google-only password change is blocked',async()=>{
 const admin=await User.create({name:'Synthetic admin',role:'admin',email:randomUUID()+'@example.test',password:'FixtureAdmin123!'});
 const token=require('jsonwebtoken').sign({id:admin._id,v:0},process.env.JWT_SECRET,{algorithm:'HS256'});
 const customer=await User.create({name:'Fictional Google user',email:randomUUID()+'@example.test',googleId:'fixture-google-only',authProvider:'google'});
 const customerToken=require('jsonwebtoken').sign({id:customer._id,v:0},process.env.JWT_SECRET,{algorithm:'HS256'});
 const denied=await request(app).put('/api/auth/password').set(auth(customerToken)).send({newPassword:'FixtureStrong123!'});
 assert.equal(denied.status,409,denied.text);assert.equal((await User.findById(customer.id).select('+password')).password,undefined);
 const paidAt=new Date('2026-01-01T12:30:00Z');
 const order=await Order.create({user:customer.id,shippingAddress:address,items:[],subtotal:100,totalAmount:100,paymentMethod:'cod',paymentInfo:{status:'paid',paidAt},orderStatus:'shipped'});
 const result=await request(app).patch('/api/admin/orders/'+order.id).set(auth(token)).send({markCodPaid:true});
 assert.equal(result.status,200,result.text);assert.equal(+new Date(result.body.order.paymentInfo.paidAt),+paidAt);
});

// Keep the namespace isolation regression in the same disposable CI entry point.
require('./portfolio-database.integration.cjs');

test('ambiguous or mismatched refund response never marks payment refunded and is not retried',async()=>{
 const user=await User.create({name:'Synthetic gateway fixture',email:randomUUID()+'@example.test',password:'Fixtureonly123!'});
 const pid='pay_fixture_refund_mismatch';
 const order=await Order.create({user:user._id,shippingAddress:address,items:[],subtotal:100,totalAmount:100,paymentMethod:'razorpay',paymentInfo:{status:'refund_pending',razorpayPaymentId:pid},orderStatus:'cancelled'});
 let calls=0;
 const provider={payments:{refund:async()=>{calls++;return {id:'rfnd_wrong',payment_id:pid,amount:10,currency:'INR',status:'processed',receipt:order.orderNumber}}}};
 const {startRefund}=require('../lib/orders');
 const first=await startRefund(order,provider);assert.equal(first.paymentInfo.status,'refund_pending');assert.equal(first.paymentInfo.refundId,undefined);assert.match(first.adminNotes,/uncertain/);
 const second=await startRefund(order,provider);assert.equal(second.paymentInfo.status,'refund_pending');assert.equal(calls,1);
});
