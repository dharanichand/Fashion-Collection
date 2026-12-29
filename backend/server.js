const { config, validate } = require('./config/env');
// Fail closed before loading models or initiating any connection.
validate();
const path = require('path');
const { randomUUID }=require('node:crypto');
const mongoose=require('mongoose');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const { rateLimit } = require('express-rate-limit');
const connectDB = require('./config/db');
const app = express();
app.set('trust proxy', 1); // Render / Railway / Nginx sit in front of the app

app.use(helmet({ contentSecurityPolicy: {
  directives:{ defaultSrc:["'self'"], scriptSrc:["'self'", "https://checkout.razorpay.com", "https://accounts.google.com"], scriptSrcAttr:["'none'"],
    styleSrc:["'self'","'unsafe-inline'","https://accounts.google.com"], imgSrc:["'self'","https:","data:"], fontSrc:["'self'"],
    connectSrc:["'self'","https://api.razorpay.com","https://accounts.google.com"], frameSrc:["https://api.razorpay.com","https://checkout.razorpay.com","https://accounts.google.com"], upgradeInsecureRequests:config.isProd?[]:null }
}, crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(compression());
app.use((req,res,next)=>{
  req.requestId=randomUUID();res.set('X-Request-ID',req.requestId);
  if(config.isProd){
    const started=process.hrtime.bigint();
    const match=/^\/api\/(auth|orders|admin|products|payment|health|config)(?:\/|$)/.exec(req.path);
    const family=match?'/api/'+match[1]:'static-or-other';
    res.on('finish',()=>console.log(JSON.stringify({event:'http',requestId:req.requestId,method:req.method,
      // Only coarse route families; never log query strings, request bodies, or account identifiers.
      route:family,status:res.statusCode,durationMs:Number(process.hrtime.bigint()-started)/1e6})));
  }
  next();
});
if (!config.isProd) app.use(morgan('dev',{skip:req=>req.originalUrl.split('?')[0].startsWith('/api/auth/shopper/google')}));
app.use(cors({
  origin: (origin, cb) => (!origin || config.clientUrls.includes(origin) ? cb(null, true) : cb(null, false)),
  credentials: true,
}));

// Webhook needs the raw body, so it is mounted BEFORE express.json()
app.use('/api/payment', require('./routes/webhook'));

app.use(express.json({ limit: '1mb' }));

const limiter = (windowMin, max, message) => rateLimit({
  windowMs: windowMin * 60 * 1000, max, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message },
});
app.use('/api', limiter(15, 600, 'Too many requests. Please slow down.'));
app.use('/api/auth/login', limiter(15, 15, 'Too many login attempts. Try again in 15 minutes.'));
app.use('/api/auth/register', limiter(60, 15, 'Too many sign-ups from this network. Try again later.'));
app.use('/api/auth/request-account-code',limiter(60,8,'Too many account email requests. Try again later.'));
app.use('/api/auth/reset-password',limiter(15,10,'Too many recovery attempts. Try again later.'));
app.use('/api/auth/demo', limiter(60, 20, 'Too many guest sessions from this network. Try again later.'));
app.use('/api/auth/shopper/register', limiter(60, 10, 'Too many account creations from this network. Try again later.'));
app.use('/api/auth/shopper/login', limiter(15, 15, 'Too many login attempts. Try again in 15 minutes.'));
app.use('/api/auth/shopper/recover', limiter(15, 10, 'Too many recovery attempts. Try again later.'));
app.use('/api/auth/shopper/recovery-code', limiter(15, 10, 'Too many recovery attempts. Try again later.'));
app.use('/api/auth/shopper/google', limiter(15, 30, 'Too many sign-in attempts. Try again later.'));
app.use('/api/orders/checkout', limiter(60, 30, 'Too many checkout attempts from this network. Try again later.'));

app.use(['/api/auth','/api/orders','/api/admin'],(_req,res,next)=>{res.set('Cache-Control','no-store');next()});
app.use('/api/config', require('./routes/config'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/admin', require('./routes/admin'));

app.get('/api/health', (req, res) => {
  const ready = require('mongoose').connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ success: ready, message: ready ? 'API and database are ready' : 'Database is not ready', time: new Date() });
});
app.use('/api', (req, res) => res.status(404).json({ success: false, message: 'Not found' }));

// In production the same server also serves the built React site (one deploy, no CORS problems)
const dist = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(path.join(dist, 'index.html'))) {
  app.use(express.static(dist, { maxAge: '7d', index: false }));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.status && err.status < 500) return res.status(err.status).json({ success: false, message: err.message });
  if (err.code === 11000) return res.status(409).json({ success: false, message: 'This record already exists' });
  if (err.name === 'ValidationError') return res.status(400).json({ success: false, message: Object.values(err.errors)[0]?.message || err.message });
  if (err.name === 'MulterError' || /Only JPG/.test(err.message)) return res.status(400).json({ success: false, message: err.message });
  if(config.isProd)console.error(JSON.stringify({event:'request_error',requestId:req.requestId,name:err.name,code:err.code,status:err.status||500}));else console.error(err);
  res.status(err.status || 500).json({ success: false, message: config.isProd ? 'Something went wrong. Please try again.' : err.message });
});

const start = async () => {
  await connectDB();
  await Promise.all([require('./models/User').init(),require('./models/Product').init(),require('./models/Order').init(),require('./models/StockMovement').init(),require('./models/PaymentEvent').init()]);
  if(config.portfolioGoogle)await require('./models/ShopperGoogleChallenge').init();
  if(config.accountMailEnabled)await require('./models/AccountMailChallenge').init();
  // First run on a developer machine: load demo products so the shop is not empty.
  // (Never in production — add real products from /admin there.)
  if (config.portfolioDemo) {
    await require('./utils/seedPortfolio')();
  } else if (!config.isProd) {
    const Product = require('./models/Product');
    if ((await Product.countDocuments()) === 0) {
      await Product.insertMany(require('./data/sampleProducts'));
      console.log('Loaded demo products (first run). Replace them from /admin.');
    }
  }
  const server=app.listen(config.port, () => {
    console.log(`\n✨ ${config.store.name} API on port ${config.port} (${config.isProd ? 'production' : 'development'})`);
    console.log(`   Online payments: ${config.razorpayEnabled ? 'ON' : 'OFF (add Razorpay keys)'} | COD: ${config.cod.enabled ? 'ON' : 'OFF'} | Image upload: ${config.cloudinaryEnabled ? 'ON' : 'OFF'}`);
  });
  let stopping=false, reconciling=false;
  const reconcileTimer=!config.portfolioDemo&&config.razorpayEnabled?setInterval(async()=>{if(stopping||reconciling)return;reconciling=true;try{await require('./lib/paymentEvents').reconcile()}catch(e){console.error('Payment reconciliation failed',e.name)}finally{reconciling=false}},30000):null;reconcileTimer?.unref();
  const stop=()=>{
    if(stopping)return;stopping=true;if(reconcileTimer)clearInterval(reconcileTimer);
    const force=setTimeout(()=>process.exit(1),10000);force.unref();
    server.close(async()=>{await mongoose.disconnect();clearTimeout(force);process.exit(0);});
  };
  process.once('SIGTERM',stop);process.once('SIGINT',stop);
};
if (require.main === module) start().catch(error => { console.error('Startup failed:', error.name || 'Error'); process.exit(1); });
module.exports = app;
