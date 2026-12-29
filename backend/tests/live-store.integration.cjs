// Production-mode entrypoint with disposable local replica set and stubbed mail provider.
// No external call or real account/payment/order is made.
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {randomBytes,randomUUID}=require('node:crypto');
const {MongoMemoryReplSet}=require('mongodb-memory-server');
const mongoose=require('mongoose'),request=require('supertest');
let mongo,app,User,Challenge,Product,Order;
const captured=[];
const beforeFetch=global.fetch;
const email='fictional-qa@example.test';
const origin='https://store.fixture.net';
const namespace='fashion_store_2026_fixture';
before(async()=>{
 mongo=await MongoMemoryReplSet.create({replSet:{count:1,ip:'127.0.0.1',args:['--nounixsocket','--setParameter','diagnosticDataCollectionEnabled=false']}});
 Object.assign(process.env,{
  NODE_ENV:'production',PORTFOLIO_DEMO:'false',MONGODB_URI:mongo.getUri(namespace),JWT_SECRET:randomBytes(32).toString('hex'),
  LIVE_STORE_CONFIRMED:'true',LIVE_STORE_DB_NAME:namespace,FULFILLMENT_CONFIRMED:'true',COD_FULFILLMENT_CONFIRMED:'true',
  STORE_SERVICEABLE_PINCODES:'522201',COD_ENABLED:'true',CLIENT_URL:origin,STORE_NAME:'Fictional integration shop',
  STORE_EMAIL:'support@fixture.net',STORE_ADDRESS:'Fictional test street',STORE_PHONE:'9000000000',
  STORE_MAIL_API_KEY:'fictional_no_real_provider_key',STORE_MAIL_FROM:'sender@fixture.net'
 });
 for(const k of Object.keys(process.env))if(/^(RAZORPAY_|GOOGLE_CLIENT_ID|CLOUDINARY_|PORTFOLIO_DB_NAME)/.test(k))delete process.env[k];
 // Intercept ONLY the fixed account-mail destination and refuse all network calls.
 global.fetch=async(url,opts)=>{
   assert.equal(url,'https://api.brevo.com/v3/smtp/email');
   const data=JSON.parse(opts.body);
   assert.equal(data.to.length,1);assert.equal(data.to[0].email,email);assert.equal(opts.headers['api-key'],'fictional_no_real_provider_key');
   captured.push(data.textContent.match(/[A-Za-z0-9_-]{43}/)[0]);
   return {ok:true,json:async()=>({messageId:'fixture-only'})};
 };
 process.env.GOOGLE_CLIENT_ID='fictional-client.apps.googleusercontent.com';
 app=require('../server');await require('../config/db')();
 User=require('../models/User');Challenge=require('../models/AccountMailChallenge');Product=require('../models/Product');Order=require('../models/Order');
 await Promise.all([User.init(),Challenge.init(),Product.init(),Order.init(),require('../models/StockMovement').init()]);
});
after(async()=>{global.fetch=beforeFetch;await mongoose.disconnect();await mongo?.stop()});
const post=(url,data,token)=>{const r=request(app).post(url).send(data).set('Origin',origin);if(token)r.set('Authorization','Bearer '+token);return r;};
test('fresh live namespace, verified email registration, one-time reset and explicit pincode enforcement',async()=>{
 const marker=await mongoose.connection.db.collection('live_store_namespace').findOne({_id:'fashion-live-store-v1'});
 assert.equal(marker.kind,'fashion-real-store');assert.equal(marker.namespace,namespace);
 assert.equal((await request(app).get('/api/health')).status,200);
 const pub=(await request(app).get('/api/config')).body;assert.equal(pub.accountMailEnabled,true);assert(!JSON.stringify(pub).includes(process.env.STORE_MAIL_API_KEY));
 const registration={email,name:'Fictional Shopper',password:'InitialTestPassword123!'};
 assert.equal((await post('/api/auth/register',registration)).status,400);
 assert.equal((await post('/api/auth/request-account-code',{email,purpose:'register'})).status,202);
 const verifyCode=captured[0];assert.equal(verifyCode.length,43);assert.equal((await Challenge.findOne({email,purpose:'register'})).digest,require('../lib/accountMail').digest(verifyCode));
 assert.equal((await post('/api/auth/request-account-code',{email,purpose:'register'})).status,202);assert.equal(captured.length,1);
 const reg=await post('/api/auth/register',{...registration,accountCode:verifyCode});assert.equal(reg.status,201,reg.text);
 assert((await User.findOne({email})).emailVerifiedAt);assert.equal(await Challenge.countDocuments({email}),0);
 assert.equal((await post('/api/auth/register',{...registration,accountCode:verifyCode})).status,400);
 const p=await Product.create({name:'Fictional ring',sku:randomUUID(),category:'rings',description:'Synthetic fixture only',stock:1,price:500});
 const payload={items:[{productId:String(p._id),quantity:1}],paymentMethod:'cod',checkoutKey:randomUUID(),expectedTotal:579,
  shippingAddress:{name:'Fictional Shopper',phone:'9000000000',street:'Synthetic test street',city:'Fictional City',state:'Andhra Pradesh',pincode:'500001'}};
 assert.equal((await post('/api/orders/checkout',payload,reg.body.token)).status,400);assert.equal(await Order.countDocuments(),0);assert.equal((await Product.findById(p._id)).stock,1);
 payload.shippingAddress.pincode='522201';assert.equal((await post('/api/orders/checkout',payload,reg.body.token)).status,201);
 assert.equal((await Product.findById(p._id)).stock,0);
 assert.equal((await post('/api/auth/request-account-code',{email,purpose:'reset'})).status,202);
 const resetCode=captured[1],newPassword='ReplacementFixture123!';
 assert.notEqual(resetCode,verifyCode);
 const reset=()=>post('/api/auth/reset-password',{email,accountCode:resetCode,newPassword});
 const attempts=await Promise.all([reset(),reset()]);assert.equal(attempts.filter(r=>r.status===200).length,1);
 assert.equal((await request(app).get('/api/auth/profile').set('Authorization','Bearer '+reg.body.token)).status,401);
 assert.equal((await post('/api/auth/login',{email,password:registration.password})).status,401);
 assert.equal((await post('/api/auth/login',{email,password:newPassword})).status,200);
 assert.equal((await reset()).status,400);
 assert.equal((await post('/api/auth/request-account-code',{email:'nobody@example.test',purpose:'reset'})).status,202);assert.equal(captured.length,2);
});

test('verified Google identity cannot take over a local account or bind a changed subject',async()=>{
 const OAuth2Client=require('google-auth-library').OAuth2Client;
 const original=OAuth2Client.prototype.verifyIdToken;
 try{
   let claims={sub:'fictional-google-subject',email:'google-fixture@example.test',email_verified:true,name:'Fictional Google Shopper'};
   OAuth2Client.prototype.verifyIdToken=async({audience})=>{assert.equal(audience,process.env.GOOGLE_CLIENT_ID);return {getPayload:()=>claims};};
   const verify=()=>post('/api/auth/google',{credential:'fixture-idtoken-123456'});
   const first=await verify();assert.equal(first.status,200,first.text);
   assert((await User.findOne({email:claims.email})).emailVerifiedAt);
   const again=await verify();assert.equal(again.status,200);assert.equal(again.body.user.id,first.body.user.id);
   claims={...claims,email};assert.equal((await verify()).status,409);
   claims={...claims,sub:'another-fictional-subject'};assert.equal((await verify()).status,409);
   claims={...claims,email:'unverified@example.test',email_verified:false};assert.equal((await verify()).status,401);
 }finally{OAuth2Client.prototype.verifyIdToken=original;}
});
