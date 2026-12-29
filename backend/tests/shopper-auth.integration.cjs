// Disposable MongoDB only; never use a real user, DB, store password or provider.
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const { randomBytes,randomUUID }=require('node:crypto');
const { MongoMemoryReplSet }=require('mongodb-memory-server');
const mongoose=require('mongoose');
const request=require('supertest');
const jwt=require('jsonwebtoken');
let mongo,app,User,Order,Product;
const origin='http://localhost:3000';
const password='Fresh-shopper-fixture-only-42!';
const bearer=t=>({Authorization:'Bearer '+t});
const authBody=(t,p={})=>({handle:t.user.shopperHandle,password,...p});
before(async()=>{
 const namespace='fashion_collections_portfolio_2026_t1';
 mongo=await MongoMemoryReplSet.create({replSet:{count:1,ip:'127.0.0.1',args:['--nounixsocket','--setParameter','diagnosticDataCollectionEnabled=false']}});
 for(const k of Object.keys(process.env))if(/^(RAZORPAY_|GOOGLE_CLIENT_ID|CLOUDINARY_|STORE_(EMAIL|PHONE|WHATSAPP|ADDRESS|INSTAGRAM|FACEBOOK)$)/.test(k))delete process.env[k];
 Object.assign(process.env,{PORTFOLIO_DEMO:'true',PORTFOLIO_DB_NAME:namespace,NODE_ENV:'test',MONGODB_URI:mongo.getUri(namespace),JWT_SECRET:randomBytes(32).toString('hex'),CLIENT_URL:origin});
 app=require('../server');
 await require('../config/db')();
 User=require('../models/User');Order=require('../models/Order');Product=require('../models/Product');
 await Promise.all([User.init(),Order.init(),Product.init()]);
});
after(async()=>{await mongoose.disconnect();await mongo?.stop()});
async function register(agent=request(app),more={}) {
 const r=await agent.post('/api/auth/shopper/register').set('Origin',origin).set('X-Forwarded-For','203.0.113.10').send({password,...more});
 assert.equal(r.status,201,r.text);
 return r;
}
test('shopper registration uses server identity, salted password hash, bounded expiry and no personal fields',async()=>{
 const r=await register(),u=r.body.user;
 assert.match(u.shopperHandle,/^shopper-[0-9a-f]{12}$/);
 assert.equal(u.email,u.shopperHandle+'@example.test');
 assert.equal(u.role,'user');assert.equal(u.name,'Shopper');assert.equal(u.password,undefined);assert.equal(u.phone,undefined);assert.equal(u.address,undefined);
 assert.match(r.headers['set-cookie'][0],/HttpOnly/i);assert.match(r.headers['set-cookie'][0],/SameSite=Strict/i);
 assert.equal(jwt.decode(r.body.token).exp-jwt.decode(r.body.token).iat,7200);
 const doc=await User.findById(u.id).select('+password');
 assert.notEqual(doc.password,password);assert.match(doc.password,/^\$2[aby]\$12\$/);
 assert(await doc.comparePassword(password));
 const remain=doc.demoExpiresAt-Date.now();assert(remain<=7*86400000&&remain>7*86400000-60000);
 assert(User.schema.indexes().some(([keys,opts])=>keys.demoExpiresAt===1&&opts.expireAfterSeconds===0));
 const count=await User.countDocuments();
 for(const extra of [{email:'forbidden@example.invalid'},{phone:'0000000000'},{name:'Fictional Name'},{role:'admin'},{address:{}},{handle:'shopper-123456789012'}]){
  assert.equal((await request(app).post('/api/auth/shopper/register').send({password,...extra})).status,400);
 }
 assert.equal((await request(app).post('/api/auth/shopper/register').set('Origin','https://untrusted.example.test').send({password})).status,403);
 assert.equal((await request(app).post('/api/auth/shopper/register').type('form').send({password})).status,415);
 assert.equal((await request(app).post('/api/auth/shopper/register').send({password:'too-short'})).status,400);
 assert.equal(await User.countDocuments(),count);
 // Public registration endpoint remains disabled for real email/password.
 assert.equal((await request(app).post('/api/auth/register').send({email:'blocked@example.invalid',name:'Fixture',password})).status,403);
});
test('registered shopper can sign out and sign in again; wrong passwords, guest identities and expired accounts are refused',async()=>{
 const agent=request.agent(app),r=await register(agent),u=r.body.user;
 assert.equal((await agent.get('/api/auth/profile')).body.user.shopperHandle,u.shopperHandle);
 assert.equal((await agent.post('/api/auth/logout').set('X-FC-Account',u.id).set('Origin','https://untrusted.example.test').send({})).status,403);
 assert.equal((await agent.post('/api/auth/logout').set('X-FC-Account',u.id).set('Origin',origin).send({})).status,200);
 assert.equal((await request(app).get('/api/auth/profile').set(bearer(r.body.token))).status,401);
 assert.equal((await agent.post('/api/auth/shopper/login').send(authBody(r.body,{password:'Wrong-fixture-password-42!'}))).status,401);
 assert.equal((await agent.post('/api/auth/shopper/login').send(authBody(r.body,{email:'forbidden@example.invalid'}))).status,400);
 const signed=await agent.post('/api/auth/shopper/login').set('Origin',origin).send(authBody(r.body));
 assert.equal(signed.status,200,signed.text);assert.equal(signed.body.user.id,u.id);
 assert.equal((await agent.get('/api/auth/profile')).body.user.id,u.id);
 const guest=await request(app).post('/api/auth/demo').send({});
 assert.equal(guest.status,201);assert.equal(guest.body.user.shopperHandle,null);assert.equal(guest.body.user.name,'Guest Shopper');
 assert(new Date(guest.body.user.expiresAt)-Date.now()<2*3600000);
 assert.equal((await request(app).post('/api/auth/shopper/login').send({handle:guest.body.user.email,password})).status,400);
 await User.updateOne({_id:u.id},{$set:{demoExpiresAt:new Date(Date.now()-1000)}});
 assert.equal((await agent.post('/api/auth/shopper/login').send(authBody(r.body))).status,401);
 assert.equal((await agent.get('/api/auth/profile')).status,401);
});
test('registered shopper shares no orders, profile edits, admin powers, real payment or stock changes',async()=>{
 const a=(await register()).body,b=(await register()).body;
 const p=await Product.create({name:'Fictional ring',sku:randomUUID(),description:'Illustrative',category:'rings',price:400,stock:4});
 const checkout={items:[{productId:p.id,quantity:1}],paymentMethod:'cod',shippingAddress:{name:'Fictional attempt',phone:'0000000000'},notes:'Fictional attempt'};
 const placed=await request(app).post('/api/orders/checkout').set(bearer(a.token)).send(checkout);
 assert.equal(placed.status,201,placed.text);
 assert.equal(placed.body.order.shippingAddress.name,'Demo Shopper');assert.equal(placed.body.order.notes,undefined);
 assert.equal(new Date(placed.body.order.demoExpiresAt).getTime(),new Date(a.user.expiresAt).getTime());
 assert.equal((await Product.findById(p.id)).stock,4);
 assert.equal((await request(app).get('/api/orders/mine').set(bearer(a.token))).body.orders.length,1);
 assert.equal((await request(app).get('/api/orders/mine').set(bearer(b.token))).body.orders.length,0);
 assert.equal((await request(app).get('/api/orders/'+placed.body.order._id).set(bearer(b.token))).status,404);
 assert.equal((await request(app).post('/api/orders/'+placed.body.order._id+'/cancel').set(bearer(b.token)).send({})).status,404);
 assert.equal((await request(app).put('/api/auth/profile').set(bearer(a.token)).send({name:'Fictional name'})).status,403);
 assert.equal((await request(app).get('/api/admin/stats').set(bearer(a.token))).status,403);
 assert.equal((await request(app).post('/api/orders/checkout').set(bearer(a.token)).send({...checkout,paymentMethod:'razorpay'})).status,400);
 const browser=request.agent(app),first=await register(browser),second=await register(browser);
 assert.equal((await browser.get('/api/orders/mine').set('X-FC-Account',first.body.user.id)).status,409);
 assert.equal((await browser.get('/api/orders/mine').set('X-FC-Account',second.body.user.id)).status,200);
});
test('new isolated registration and login have separate network bounds',async()=>{
 for(const [endpoint,limit,ip] of [['register',10,'203.0.113.21'],['login',15,'203.0.113.22']]){
  for(let i=0;i<limit;i++){
   const r=await request(app).post('/api/auth/shopper/'+endpoint).set('X-Forwarded-For',ip).send({});
   assert.equal(r.status,400,r.text);
  }
  assert.equal((await request(app).post('/api/auth/shopper/'+endpoint).set('X-Forwarded-For',ip).send({})).status,429);
 }
});
