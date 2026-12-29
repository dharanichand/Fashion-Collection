const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const express = require('express');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const MailChallenge=require('../models/AccountMailChallenge');
const accountMail=require('../lib/accountMail');
const {transaction}=require('../lib/orders');
const { protect } = require('../middleware/auth');
const { config } = require('../config/env');
const asyncHandler = require('../lib/asyncHandler');
const { validate, z, phone, pincode } = require('../lib/validate');

const router = express.Router();
const googleClient = new OAuth2Client(config.googleClientId);

const generateToken = user => jwt.sign({ id:user._id, v:user.tokenVersion || 0 }, config.jwtSecret, { expiresIn:'2h', algorithm:'HS256' });
const cookieOptions={httpOnly:true,secure:config.isProd,sameSite:'strict',maxAge:2*60*60*1000,path:'/api'};
function sessionToken(res,user) {const token=generateToken(user);res.cookie('fc_session',token,cookieOptions);return token;}
const shopperHandlePattern = /^shopper-[0-9a-f]{12}$/;
const shopperEmailSuffix = '@example.test';
const guestLifetime = 2 * 60 * 60 * 1000;
const shopperLifetime = 7 * 24 * 60 * 60 * 1000;
const shopperHandleOf = (u) => {
  const handle = u.email?.endsWith(shopperEmailSuffix) ? u.email.slice(0, -shopperEmailSuffix.length) : '';
  return config.portfolioDemo && shopperHandlePattern.test(handle) ? handle : null;
};
const safeUser = (u) => ({
  id: u._id, name: config.portfolioDemo ? (shopperHandleOf(u) ? 'Shopper' : 'Guest Shopper') : u.name, email: u.email,
  role: u.role, authProvider: u.authProvider, ...(config.portfolioDemo ? {} : {phone:u.phone,avatar:u.avatar,address:u.address}),
  ...(config.portfolioDemo ? { shopperHandle: shopperHandleOf(u), expiresAt: u.demoExpiresAt } : {}),
});

// Guests never enter personal information or credentials.
// A signed token belongs only to the isolated synthetic account.
router.post('/demo', asyncHandler(async (req, res) => {
  if (!config.portfolioDemo) return res.status(404).json({ success: false, message: 'Demo mode is disabled' });
  const id = crypto.randomUUID();
  const demoExpiresAt = new Date(Date.now() + guestLifetime);
  const user = await User.create({ name: 'Demo Shopper', email: `demo-${id}@example.test`, password: crypto.randomBytes(32).toString('hex'), demoExpiresAt });
  res.status(201).json({ success: true, token: sessionToken(res,user), user: safeUser(user) });
}));
const blockDemo = (req, res, next) => config.portfolioDemo
  ? res.status(403).json({ success: false, message: 'Use the shopper sign-in or guest option; personal information is not collected.' }) : next();

const email = z.string().trim().toLowerCase().max(254).email('Enter a valid email');
const password = z.string().min(8, 'Password must be at least 8 characters').max(100).refine(v=>Buffer.byteLength(v)<=72,'Password must be at most 72 UTF-8 bytes');

// A separate, pseudonymous registration never unblocks real-account routes.
// The server issues the sign-in identifier: clients cannot submit names,
// email addresses, phone numbers, roles or delivery/contact information.
const shopperPassword = z.string().min(12, 'Use a new password of at least 12 characters').max(72)
  .refine(v => Buffer.byteLength(v, 'utf8') <= 72, 'Password must be at most 72 UTF-8 bytes');
const shopperHandle = z.string().trim().toLowerCase().regex(shopperHandlePattern, 'Enter your assigned shopper ID');
const recoveryCode = z.string().trim().regex(/^[A-Za-z0-9_-]{43}$/, 'Enter your saved recovery code');
const recoveryDigest = code=>crypto.createHash('sha256').update(code,'utf8').digest('hex');
const issueRecovery = ()=>{const code=crypto.randomBytes(32).toString('base64url');return {code,digest:recoveryDigest(code)}};
const activeLocalShopper = () => ({role:'user',authProvider:'local', demoExpiresAt:{$gt:new Date()}});

const onlyShopperMode = (req,res,next) => {
  if (!config.portfolioDemo) return res.status(404).json({success:false,message:'Not found'});
  const origin = req.get('origin');
  if (origin && !config.clientUrls.includes(origin) && origin !== req.protocol+'://'+req.get('host')) {
    return res.status(403).json({success:false,message:'Invalid request origin'});
  }
  if (!req.is('application/json')) return res.status(415).json({success:false,message:'JSON request required'});
  return next();
};
router.post('/shopper/register', onlyShopperMode, validate(z.object({password:shopperPassword}).strict()), asyncHandler(async (req,res) => {
  const handle = 'shopper-' + crypto.randomBytes(6).toString('hex');
  const recovery = issueRecovery();
  const user = await User.create({
    name:'Shopper', email:handle+shopperEmailSuffix, password:req.body.password,
    authProvider:'local', role:'user', shopperRecoveryDigest:recovery.digest, demoExpiresAt:new Date(Date.now()+shopperLifetime)
  });
  res.status(201).json({success:true,message:'Account created',token:sessionToken(res,user),user:safeUser(user),recoveryCode:recovery.code});
}));
router.post('/shopper/login', onlyShopperMode, validate(z.object({handle:shopperHandle,password:shopperPassword}).strict()), asyncHandler(async (req,res) => {
  const user = await User.findOne({
    email:req.body.handle+shopperEmailSuffix, role:'user',authProvider:'local',demoExpiresAt:{$gt:new Date()}
  }).select('+password');
  if (!user || !(await user.comparePassword(req.body.password)) || user.demoExpiresAt <= new Date()) {
    return res.status(401).json({success:false,message:'Invalid shopper ID or password, or account expired'});
  }
  return res.json({success:true,message:'Login successful',token:sessionToken(res,user),user:safeUser(user)});
}));

// Recovery secrets are 256 random bits, hashed before storage. A reset uses a single atomic
// compare-and-swap, so concurrent/replayed codes cannot change a password twice.
router.post('/shopper/recover', onlyShopperMode, validate(z.object({handle:shopperHandle,recoveryCode,newPassword:shopperPassword}).strict()), asyncHandler(async (req,res)=>{
  const digest=recoveryDigest(req.body.recoveryCode);
  const eligible={...activeLocalShopper(),email:req.body.handle+shopperEmailSuffix,shopperRecoveryDigest:digest};
  const user=await User.findOne(eligible).select('_id tokenVersion');
  if(!user) return res.status(401).json({success:false,message:'Shopper ID or recovery code is invalid, or account expired'});
  const next=issueRecovery(), hash=await bcrypt.hash(req.body.newPassword,12);
  const result=await User.updateOne({...eligible,demoExpiresAt:{$gt:new Date()},_id:user._id,tokenVersion:user.tokenVersion||0},{$set:{password:hash,shopperRecoveryDigest:next.digest},$inc:{tokenVersion:1}});
  if(result.modifiedCount!==1) return res.status(401).json({success:false,message:'Shopper ID or recovery code is invalid, or account expired'});
  res.json({success:true,message:'Password reset. Sign in using your new password.',recoveryCode:next.code});
}));
// Existing local shoppers can establish/replace the recovery key after authenticating with their current password.
router.post('/shopper/recovery-code', onlyShopperMode, protect, validate(z.object({currentPassword:shopperPassword}).strict()), asyncHandler(async(req,res)=>{
  if(!shopperHandleOf(req.user)||req.user.authProvider!=='local')return res.status(403).json({success:false,message:'Sign in with your shopper account'});
  const eligible={...activeLocalShopper(),_id:req.user._id,tokenVersion:req.user.tokenVersion||0};
  const user=await User.findOne(eligible).select('+password');
  if(!user||!(await user.comparePassword(req.body.currentPassword)))return res.status(400).json({success:false,message:'Current password is incorrect'});
  const next=issueRecovery();
  // Match existing hash, password and version to avoid racing another reset or reissue.
  const prior=await User.findOne(eligible).select('+shopperRecoveryDigest +password');
  if(!prior||prior.password!==user.password)return res.status(409).json({success:false,message:'Your account changed. Sign in and try again.'});
  const result=await User.updateOne({...eligible,demoExpiresAt:{$gt:new Date()},password:user.password,shopperRecoveryDigest:prior.shopperRecoveryDigest||{$exists:false}},{$set:{shopperRecoveryDigest:next.digest}});
  if(result.modifiedCount!==1)return res.status(409).json({success:false,message:'Recovery code changed. Try again.'});
  res.json({success:true,recoveryCode:next.code});
}));

// Google authorization code flow uses an independent client, fixed callback, openid-only scope,
// server-generated state/nonce and PKCE, and a short-lived HttpOnly Lax transaction cookie.
const googleTransactionOptions={httpOnly:true,secure:config.isProd,sameSite:'lax',path:'/api/auth/shopper/google',maxAge:10*60*1000};
const googleStateIssuer='fashion-shopper-oauth',googleStateAudience='shopper-google-callback';
const getPortfolioGoogle=()=> config.portfolioGoogle && new OAuth2Client(config.portfolioGoogle.clientId,config.portfolioGoogle.clientSecret,config.portfolioGoogle.redirectUri);
const googleStateKey=()=>crypto.createHmac('sha256',config.portfolioGoogle.identityKey).update('fashion-google-state-v1').digest();
const challengeDigest=state=>crypto.createHash('sha256').update(state).digest('hex');
async function providerDeadline(promise){
  let timer;
  try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Google request timeout')),10000);timer.unref?.()})]);}
  finally{clearTimeout(timer);}
}

function readCookie(req,key) {
  const raw=(req.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(key+'='));
  return raw ? decodeURIComponent(raw.slice(key.length+1)) : '';
}
router.post('/shopper/google/start',onlyShopperMode,validate(z.object({}).strict()),asyncHandler(async(req,res)=>{
  const client=getPortfolioGoogle();
  if(!client) return res.status(503).json({success:false,message:'Google sign-in is not configured.'});
  const verifier=crypto.randomBytes(32).toString('base64url'),state=crypto.randomBytes(32).toString('base64url'),nonce=crypto.randomBytes(32).toString('base64url');
  const challenge=crypto.createHash('sha256').update(verifier).digest('base64url');
  const Challenge=require('../models/ShopperGoogleChallenge');
  await Challenge.create({_id:challengeDigest(state),expiresAt:new Date(Date.now()+10*60*1000)});
  const signed=jwt.sign({verifier,state,nonce},googleStateKey(),{algorithm:'HS256',issuer:googleStateIssuer,audience:googleStateAudience,expiresIn:'10m'});
  res.cookie('fc_google_tx',signed,googleTransactionOptions);
  const url=client.generateAuthUrl({scope:['openid'],state,nonce,code_challenge:challenge,code_challenge_method:'S256',prompt:'select_account'});
  res.json({success:true,url});
}));
router.get('/shopper/google/callback',asyncHandler(async(req,res)=>{
  const client=getPortfolioGoogle();
  if(!config.portfolioDemo||!client) return res.status(404).json({success:false,message:'Google sign-in unavailable.'});
  const failed=()=>res.redirect(303,'/auth?google=failed');
  res.clearCookie('fc_google_tx',{...googleTransactionOptions,maxAge:undefined});
  res.set('Referrer-Policy','no-referrer');
  try {
    if(typeof req.query.code!=='string'||req.query.code.length>4096||typeof req.query.state!=='string'||req.query.state.length!==43||req.query.error)return failed();
    const tx=jwt.verify(readCookie(req,'fc_google_tx'),googleStateKey(),{algorithms:['HS256'],issuer:googleStateIssuer,audience:googleStateAudience});
    if(tx.state!==req.query.state||typeof tx.verifier!=='string'||typeof tx.nonce!=='string')return failed();
    const used=await require('../models/ShopperGoogleChallenge').findOneAndDelete({_id:challengeDigest(tx.state),expiresAt:{$gt:new Date()}});
    if(!used)return failed();
    const {tokens}=await providerDeadline(client.getToken({code:req.query.code,codeVerifier:tx.verifier,redirect_uri:config.portfolioGoogle.redirectUri}));
    const ticket=await providerDeadline(client.verifyIdToken({idToken:tokens.id_token,audience:config.portfolioGoogle.clientId}));
    const p=ticket.getPayload();
    if(!p||!['accounts.google.com','https://accounts.google.com'].includes(p.iss)||p.aud!==config.portfolioGoogle.clientId||
      !Number.isFinite(p.exp)||p.exp<=Date.now()/1000||p.nonce!==tx.nonce||typeof p.sub!=='string'||p.sub.length<1||p.sub.length>255)return failed();
    // Use a domain-separated HMAC. Do not read/store email, name, avatar or provider tokens.
    const digest=crypto.createHmac('sha256',config.portfolioGoogle.identityKey).update('fashion-google-subject-v1\0'+p.sub).digest('hex');
    let user=await User.findOne({shopperGoogleDigest:digest,authProvider:'google',role:'user'});
    if(!user){
      try{
        user=await User.create({name:'Shopper',email:'shopper-'+crypto.randomBytes(6).toString('hex')+shopperEmailSuffix,shopperGoogleDigest:digest,authProvider:'google',role:'user',demoExpiresAt:new Date(Date.now()+shopperLifetime)});
      } catch(error){
        if(error.code!==11000)throw error;
        user=await User.findOne({shopperGoogleDigest:digest,authProvider:'google',role:'user'});
      }
    }
    if(!user||!shopperHandleOf(user)||!user.demoExpiresAt||user.demoExpiresAt<=new Date())return failed();
    sessionToken(res,user);
    return res.redirect(303,'/profile');
  } catch {return failed();}
}));

// Real-store accounts are created only after control of the address is proved.
// Requests have a generic response and a durable per-address cooldown; no provider
// response, raw code, email address or user identity is ever logged or returned.
const actualAccountCode=z.string().trim().regex(/^[A-Za-z0-9_-]{43}$/,'Enter the code from your email');
const onlyLiveMail=(req,res,next)=>accountMail.eligible() ? next() : res.status(404).json({success:false,message:'Not found'});
router.post('/request-account-code', onlyLiveMail, validate(z.object({email,purpose:z.enum(['register','reset'])}).strict()), asyncHandler(async (req,res)=>{
  const {email,purpose}=req.body;
  const answer=()=>res.status(202).json({success:true,message:'If this address is eligible, check your inbox for a code. It may take a few minutes.'});
  const user=await User.findOne({email}).select('_id role authProvider tokenVersion emailVerifiedAt');
  if(purpose==='register'&&user || purpose==='reset'&&(!user||user.role!=='user'||user.authProvider!=='local'||!user.emailVerifiedAt))return answer();
  const now=new Date(),code=accountMail.makeCode();
  try {
    const claimed=await MailChallenge.findOneAndUpdate({email,purpose,requestedAt:{$lte:new Date(+now-60000)}},
      {$set:{digest:accountMail.digest(code),requestedAt:now,expiresAt:new Date(+now+15*60*1000),...(user?{userId:user._id,tokenVersion:user.tokenVersion||0}:{})}},
      {upsert:true,new:true});
    if(claimed)try{await accountMail.sendCode({email,code,purpose});}catch{console.error('Account mail acceptance unavailable');}
  }catch(e){if(e.code!==11000)throw e;}
  return answer();
}));

router.post('/register', blockDemo, validate(z.object({
  name: z.string().trim().min(2, 'Enter your name').max(80),
  email, password,
  phone: phone.optional().or(z.literal('')),
  accountCode:actualAccountCode.optional()
})), asyncHandler(async (req, res) => {
  const { name, email, password, phone, accountCode } = req.body;
  let user;
  if(config.isProd) {
    if(!accountMail.eligible()||!accountCode)return res.status(400).json({success:false,message:'Verify your email to create an account.'});
    if(Buffer.byteLength(password)<12)return res.status(400).json({success:false,message:'Use a password of at least 12 characters.'});
    user=await transaction(async session=>{
      const challenge=await MailChallenge.findOneAndDelete({email,purpose:'register',digest:accountMail.digest(accountCode),expiresAt:{$gt:new Date()}}).session(session);
      if(!challenge)return null;
      return (await User.create([{name,email,password,phone:phone||undefined,authProvider:'local',emailVerifiedAt:new Date()}],{session}))[0];
    });
    if(!user)return res.status(400).json({success:false,message:'Invalid or expired verification code.'});
  }else{
    if(await User.findOne({email}))return res.status(400).json({success:false,message:'Email already registered. Please log in.'});
    user=await User.create({name,email,password,phone:phone||undefined,authProvider:'local'});
  }
  res.status(201).json({ success: true, message: 'Account created', token: sessionToken(res,user), user: safeUser(user) });
}));

router.post('/reset-password',onlyLiveMail,validate(z.object({email,accountCode:actualAccountCode,newPassword:shopperPassword}).strict()),asyncHandler(async(req,res)=>{
  const {email,accountCode,newPassword}=req.body, hash=await bcrypt.hash(newPassword,12);
  const changed=await transaction(async session=>{
    const challenge=await MailChallenge.findOne({email,purpose:'reset',digest:accountMail.digest(accountCode),expiresAt:{$gt:new Date()}}).session(session);
    if(!challenge)return false;
    const result=await User.updateOne({_id:challenge.userId,email,role:'user',authProvider:'local',emailVerifiedAt:{$exists:true},tokenVersion:challenge.tokenVersion},{$set:{password:hash},$inc:{tokenVersion:1}},{session});
    if(result.modifiedCount!==1)return false;
    await MailChallenge.deleteOne({_id:challenge._id},{session});
    return true;
  });
  if(!changed)return res.status(400).json({success:false,message:'Invalid or expired recovery code.'});
  res.clearCookie('fc_session',{...cookieOptions,maxAge:undefined});
  res.json({success:true,message:'Password reset. Sign in using your new password.'});
}));

router.post('/login', blockDemo, validate(z.object({ email, password: z.string().min(1).max(100) })),
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ email: req.body.email }).select('+password');
    if (!user || (config.isProd && user.role==='user' && !user.emailVerifiedAt) || !(await user.comparePassword(req.body.password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }
    res.json({ success: true, message: 'Login successful', token: sessionToken(res,user), user: safeUser(user) });
  }));

router.post('/google', blockDemo, validate(z.object({ credential: z.string().min(10) })), asyncHandler(async (req, res) => {
  if (!config.googleClientId) {
    return res.status(400).json({ success: false, message: 'Google login is not configured on the server.' });
  }
  let payload;
  try {
    const ticket = await providerDeadline(googleClient.verifyIdToken({ idToken: req.body.credential, audience: config.googleClientId }));
    payload = ticket.getPayload();
  } catch (e) {
    return res.status(401).json({ success: false, message: 'Google login failed. Please try again.' });
  }
  if (!payload?.email || !payload.email_verified || typeof payload.sub!=='string' || !payload.sub || payload.sub.length>255) {
    return res.status(401).json({ success: false, message: 'Google email is not verified' });
  }
  const mail = payload.email.toLowerCase();
  const priorSubject=await User.findOne({googleId:payload.sub});
  if(priorSubject&&priorSubject.email!==mail)return res.status(409).json({success:false,message:'Google account email changed. Contact support to recover access securely.'});
  let user = await User.findOne({ email: mail });
  if (user) {
    if (!user.googleId || user.googleId !== payload.sub) return res.status(409).json({success:false,message:'Sign in using the original account method. Contact support to link this Google account securely.'});
  } else {
    user = await User.create({
      name: payload.name || mail.split('@')[0], email: mail,
      googleId: payload.sub, avatar: payload.picture, authProvider: 'google', emailVerifiedAt:new Date(),
    });
  }
  if(config.isProd&&!user.emailVerifiedAt){user.emailVerifiedAt=new Date();await user.save();}
  res.json({ success: true, message: 'Google login successful', token: sessionToken(res,user), user: safeUser(user) });
}));

router.get('/profile', protect, (req, res) => res.json({ success: true, user: safeUser(req.user) }));

router.put('/profile', blockDemo, protect, validate(z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: phone.optional().or(z.literal('')),
  address: z.object({
    street: z.string().trim().max(200).optional(),
    city: z.string().trim().max(80).optional(),
    state: z.string().trim().max(80).optional(),
    pincode: pincode.optional().or(z.literal('')),
  }).optional(),
})), asyncHandler(async (req, res) => {
  const user = await User.findByIdAndUpdate(req.user._id, { $set: req.body }, { new: true, runValidators: true }).select('-password');
  res.json({ success: true, user: safeUser(user) });
}));

router.put('/password', blockDemo, protect, validate(z.object({
  currentPassword: z.string().max(100).optional(),
  newPassword: password,
})), asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password');
  if (!user.password || user.authProvider==='google') return res.status(409).json({success:false,message:'Changing to local credentials requires fresh account verification. Continue signing in with Google.'});
  if (!(await user.comparePassword(req.body.currentPassword || ''))) {
    return res.status(400).json({ success: false, message: 'Current password is incorrect' });
  }
  user.password = req.body.newPassword;
  user.tokenVersion=(user.tokenVersion||0)+1;
  if (user.authProvider === 'google') user.authProvider = 'local';
  await user.save();
  res.clearCookie('fc_session',{...cookieOptions,maxAge:undefined});
  res.json({ success: true, message: 'Password updated; please sign in again' });
}));

router.post('/logout', protect, asyncHandler(async(req,res)=>{
  await User.updateOne({_id:req.user._id},{$inc:{tokenVersion:1}});
  res.clearCookie('fc_session',{...cookieOptions,maxAge:undefined});
  res.json({success:true});
}));
module.exports = router;
