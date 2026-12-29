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
 for(const k of Object.keys(process.env))if(/^(RAZORPAY_|PORTFOLIO_GOOGLE_|GOOGLE_CLIENT_ID|CLOUDINARY_|STORE_(EMAIL|PHONE|WHATSAPP|ADDRESS|INSTAGRAM|FACEBOOK)$)/.test(k))delete process.env[k];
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

test('one-use recovery is random, hash-only, account-bound and revokes all old tokens',async()=>{
 const {createHash}=require('node:crypto');
 const a=(await register()).body,b=(await register()).body,code=a.recoveryCode;
 const nextPassword='Recovery-fixture-new-phrase-123!';
 assert.match(code,/^[A-Za-z0-9_-]{43}$/);assert.notEqual(a.recoveryCode,b.recoveryCode);
 const stored=await User.findById(a.user.id).select('+shopperRecoveryDigest +password');
 assert.equal(stored.shopperRecoveryDigest,createHash('sha256').update(code).digest('hex'));
 assert.equal((await User.findById(a.user.id)).shopperRecoveryDigest,undefined);
 const profile=await request(app).get('/api/auth/profile').set(bearer(a.token));
 assert.equal(profile.body.recoveryCode,undefined);assert.equal(profile.body.user.shopperRecoveryDigest,undefined);
 const reset=(handle,recoveryCode)=>request(app).post('/api/auth/shopper/recover').set('X-Forwarded-For','203.0.113.40').set('Origin',origin).send({handle,recoveryCode,newPassword:nextPassword});
 assert.equal((await reset(b.user.shopperHandle,code)).status,401);
 assert.equal((await reset(a.user.shopperHandle,'z'.repeat(43))).status,401);
 assert.equal((await request(app).post('/api/auth/shopper/recover').set('Origin','https://untrusted.example.test').send({handle:a.user.shopperHandle,recoveryCode:code,newPassword:nextPassword})).status,403);
 const results=await Promise.all([reset(a.user.shopperHandle,code),reset(a.user.shopperHandle,code)]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,401]);
 const result=results.find(r=>r.status===200).body;
 assert.match(result.recoveryCode,/^[A-Za-z0-9_-]{43}$/);assert.notEqual(result.recoveryCode,code);
 assert.equal(result.token,undefined);
 assert.equal((await request(app).get('/api/auth/profile').set(bearer(a.token))).status,401);
 assert.equal((await request(app).get('/api/auth/profile').set(bearer(b.token))).status,200);
 assert.equal((await request(app).post('/api/auth/shopper/login').send({handle:a.user.shopperHandle,password})).status,401);
 assert.equal((await request(app).post('/api/auth/shopper/login').send({handle:a.user.shopperHandle,password:nextPassword})).status,200);
 assert.equal((await reset(a.user.shopperHandle,code)).status,401);
 assert.equal((await reset(a.user.shopperHandle,result.recoveryCode)).status,200);
});

test('existing local account can set a recovery code only with its current password; guests, expired and unauthenticated requests fail',async()=>{
 const a=(await register()).body;
 await User.updateOne({_id:a.user.id},{$unset:{shopperRecoveryDigest:1}});
 const generate=(token,pw,extra={})=>request(app).post('/api/auth/shopper/recovery-code').set(bearer(token)).set('Origin',origin).send({currentPassword:pw,...extra});
 assert.equal((await request(app).post('/api/auth/shopper/recovery-code').send({currentPassword:password})).status,401);
 assert.equal((await generate(a.token,'Wrong-fixture-phrase-42!')).status,400);
 assert.equal((await generate(a.token,password,{email:'blocked@example.invalid'})).status,400);
 const first=await generate(a.token,password);assert.equal(first.status,200,first.text);
 const second=await generate(a.token,password);assert.equal(second.status,200,second.text);
 assert.notEqual(first.body.recoveryCode,second.body.recoveryCode);
 const reset=(code)=>request(app).post('/api/auth/shopper/recover').set('X-Forwarded-For','203.0.113.41').send({handle:a.user.shopperHandle,recoveryCode:code,newPassword:'New-recovery-fixture-77!'});
 assert.equal((await reset(first.body.recoveryCode)).status,401);
 const guest=(await request(app).post('/api/auth/demo').send({})).body;
 assert.equal((await generate(guest.token,password)).status,403);
 await User.updateOne({_id:a.user.id},{$set:{demoExpiresAt:new Date(Date.now()-1000)}});
 assert.equal((await reset(second.body.recoveryCode)).status,401);
 assert.equal((await generate(a.token,password)).status,401);
});

test('Google OIDC feature gates and one-time PKCE/state/nonce callback with mocked provider, no PII retention',async()=>{
 const {config}=require('../config/env');
 const {OAuth2Client}=require('google-auth-library');
 const crypto=require('node:crypto');
 const begin=()=>request(app).post('/api/auth/shopper/google/start').set('X-Forwarded-For','203.0.113.51').set('Origin',origin).send({});
 const selected=config.portfolioGoogle;
 config.portfolioGoogle=null;
 assert.equal((await request(app).get('/api/config')).body.shopperGoogleEnabled,false);
 assert.equal((await begin()).status,503);
 assert.equal((await request(app).get('/api/auth/shopper/google/callback')).status,404);
 const fake={clientId:'fixture-client.apps.googleusercontent.com',clientSecret:'test-only-fake-client-secret',identityKey:crypto.randomBytes(32).toString('hex'),redirectUri:'https://fixture.example.test/api/auth/shopper/google/callback'};
 config.portfolioGoogle=fake;
 const proto=OAuth2Client.prototype,origGet=proto.getToken,origVerify=proto.verifyIdToken;
 let expected, override={},calls=0;
 proto.getToken=async function(opts){
  calls++;assert.equal(opts.code,'fixture-code');assert.equal(opts.redirect_uri,fake.redirectUri);
  assert.equal(crypto.createHash('sha256').update(opts.codeVerifier).digest('base64url'),expected.searchParams.get('code_challenge'));
  return {tokens:{id_token:'provider-mock-only'}};
 };
 proto.verifyIdToken=async function(opts){
  assert.equal(opts.audience,fake.clientId);assert.equal(opts.idToken,'provider-mock-only');
  return {getPayload:()=>({iss:'https://accounts.google.com',sub:'fictional-provider-subject-1',aud:fake.clientId,exp:Math.floor(Date.now()/1000)+300,nonce:expected.searchParams.get('nonce'),email:'not-stored@example.invalid',name:'Not Stored',picture:'https://example.invalid/picture',...override})};
 };
 try{
  const publicCfg=await request(app).get('/api/config');
  assert.equal(publicCfg.body.shopperGoogleEnabled,true);assert.equal(publicCfg.body.googleClientId,null);
  assert(!JSON.stringify(publicCfg.body).includes(fake.clientSecret));assert(!JSON.stringify(publicCfg.body).includes(fake.identityKey));
  const start=async()=>{const r=await begin();assert.equal(r.status,200,r.text);
    expected=new URL(r.body.url);
    assert.equal(expected.origin,'https://accounts.google.com');assert.equal(expected.searchParams.get('scope'),'openid');
    assert.equal(expected.searchParams.get('code_challenge_method'),'S256');
    assert.match(r.headers['set-cookie'][0],/HttpOnly/i);assert.match(r.headers['set-cookie'][0],/SameSite=Lax/i);
    return r.headers['set-cookie'][0].split(';')[0];};
  const cb=(cookie,state=expected.searchParams.get('state'))=>{
    let q=request(app).get('/api/auth/shopper/google/callback').set('X-Forwarded-For','203.0.113.51').query({code:'fixture-code',state});
    return cookie?q.set('Cookie',cookie):q;
  };
  let cookie=await start();
  assert.equal((await cb(null)).headers.location,'/auth?google=failed');
  assert.equal((await cb(cookie,'wrong-state')).headers.location,'/auth?google=failed');
  const tampered=cookie.slice(0,-3)+'abc';
  assert.equal((await cb(tampered)).headers.location,'/auth?google=failed');assert.equal(calls,0);
  const good=await cb(cookie);assert.equal(good.status,303);assert.equal(good.headers.location,'/profile');
  assert.equal(calls,1);
  const session=(good.headers['set-cookie']||[]).find(x=>x.startsWith('fc_session=')).split(';')[0];
  const profile=await request(app).get('/api/auth/profile').set('Cookie',session);
  assert.equal(profile.status,200,profile.text);assert.equal(profile.body.user.authProvider,'google');
  assert.match(profile.body.user.shopperHandle,/^shopper-[a-f0-9]{12}$/);assert.equal(profile.body.user.name,'Shopper');
  const first=profile.body.user.id,doc=await User.findById(first).select('+shopperGoogleDigest +password');
  assert.match(doc.shopperGoogleDigest,/^[a-f0-9]{64}$/);
  assert.equal(doc.googleId,undefined);assert.equal(doc.avatar,undefined);assert.equal(doc.password,undefined);
  const raw=JSON.stringify(doc);for(const v of ['not-stored@example.invalid','Not Stored','example.invalid/picture','fictional-provider-subject-1','provider-mock-only'])assert(!raw.includes(v));
  assert.equal((await cb(cookie)).headers.location,'/auth?google=failed');assert.equal(calls,1);
  cookie=await start();const same=await cb(cookie);assert.equal(same.headers.location,'/profile');
  const sameSession=(same.headers['set-cookie']||[]).find(x=>x.startsWith('fc_session=')).split(';')[0];
  assert.equal((await request(app).get('/api/auth/profile').set('Cookie',sameSession)).body.user.id,first);
  for(const bad of [{nonce:'wrong'},{aud:'bad'},{iss:'https://wrong.example.test'},{exp:1}]){
    override=bad;cookie=await start();assert.equal((await cb(cookie)).headers.location,'/auth?google=failed');
    assert.equal((await cb(cookie)).headers.location,'/auth?google=failed');
  }
  assert.equal(await User.countDocuments({authProvider:'google'}),1);
  assert.equal((await request(app).post('/api/auth/shopper/login').send({handle:doc.email.split('@')[0],password})).status,401);
  const c=await require('../models/ShopperGoogleChallenge').countDocuments();assert.equal(c,0);
 }finally{proto.getToken=origGet;proto.verifyIdToken=origVerify;config.portfolioGoogle=selected;}
});
