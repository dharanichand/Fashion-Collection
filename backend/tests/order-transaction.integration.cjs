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
  StockMovement=require('../models/StockMovement');await Promise.all([Product.init(),Order.init(),User.init(),StockMovement.init()]);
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

test('HttpOnly cookie session and cross-origin mutation protection',async()=>{const a=request.agent(app);const reg=await a.post('/api/auth/register').send({name:'Cookie tester',email:randomUUID()+'@example.test',password:'Cookie-test123'});assert.equal(reg.status,201,reg.text);assert.match(reg.headers['set-cookie'][0],/HttpOnly/i);assert.match(reg.headers['set-cookie'][0],/SameSite=Strict/i);assert.equal((await a.get('/api/auth/profile')).status,200);assert.equal((await a.post('/api/auth/logout').set('Origin','https://untrusted.example.test').send({})).status,403);assert.equal((await a.post('/api/auth/logout').set('Origin','http://localhost:3000').send({})).status,200);assert.equal((await a.get('/api/auth/profile')).status,401);});
