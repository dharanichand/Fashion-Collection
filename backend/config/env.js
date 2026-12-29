require('dotenv').config();
const { portfolioDatabaseProblems } = require('./portfolioDatabase');
const { liveStoreProblems } = require('./liveStore');

const isProd = process.env.NODE_ENV === 'production';
const num = (v, d) => (v !== undefined && v !== '' && !Number.isNaN(Number(v)) ? Number(v) : d);
const bool = (v, d) => (v === undefined || v === '' ? d : String(v).toLowerCase() === 'true');

const portfolioDemo = bool(process.env.PORTFOLIO_DEMO, false);

const config = {
  isProd,
  portfolioDemo,
  portfolioDb: process.env.PORTFOLIO_DB_NAME,
  port: num(process.env.PORT, 5000),
  mongoUri: process.env.MONGODB_URI || (portfolioDemo || isProd ? undefined : process.env.MONGO_URI),
  liveStore: {
    confirmed: bool(process.env.LIVE_STORE_CONFIRMED,false),
    database:process.env.LIVE_STORE_DB_NAME,
    explicitMongoUri:Boolean(process.env.MONGODB_URI),
    fulfillmentConfirmed:bool(process.env.FULFILLMENT_CONFIRMED,false),
    codConfirmed:bool(process.env.COD_FULFILLMENT_CONFIRMED,false),
    pincodes:(process.env.STORE_SERVICEABLE_PINCODES||'').split(',').map(v=>v.trim()).filter(Boolean),
  },
  jwtSecret: process.env.JWT_SECRET,
  clientUrls: (process.env.CLIENT_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:3000,http://localhost:5173')
    .split(',').map((s) => s.trim()).filter(Boolean),

  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID,
    keySecret: process.env.RAZORPAY_KEY_SECRET,
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET,
  },
  googleClientId: process.env.GOOGLE_CLIENT_ID,
  accountMail:{apiKey:process.env.STORE_MAIL_API_KEY,from:process.env.STORE_MAIL_FROM},

  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  },

  shipping: {
    charge: num(process.env.SHIPPING_CHARGE, 79),
    freeAbove: num(process.env.FREE_SHIPPING_ABOVE, 999),
  },
  cod: {
    enabled: bool(process.env.COD_ENABLED, !isProd),
    fee: num(process.env.COD_FEE, 0),
    maxAmount: num(process.env.COD_MAX_AMOUNT, 10000),
  },

  store: {
    name: process.env.STORE_NAME || 'Fashion Collections',
    tagline: process.env.STORE_TAGLINE || 'Rolled Gold Jewellery',
    phone: process.env.STORE_PHONE || '',
    whatsapp: (process.env.STORE_WHATSAPP || process.env.STORE_PHONE || '').replace(/\D/g, ''),
    email: process.env.STORE_EMAIL || '',
    address: process.env.STORE_ADDRESS || '',
    instagram: process.env.STORE_INSTAGRAM || '',
    facebook: process.env.STORE_FACEBOOK || '',
    returnDays: num(process.env.RETURN_DAYS, 7),
  },
};

if (config.portfolioDemo) {
  // A public portfolio is not a real shop. No external payment/upload/login/contact data.
  config.googleClientId = undefined;
  config.razorpay = {};
  config.cloudinary = {};
  config.accountMail={};
  Object.assign(config.store, { phone: "", whatsapp: "", email: "", address: "", instagram: "", facebook: "" });
  config.cod.enabled = true;
}

config.razorpayEnabled = Boolean(
  config.razorpay.keyId && config.razorpay.keySecret &&
  config.razorpay.keyId.startsWith('rzp_') &&
  !/your_|placeholder/i.test(config.razorpay.keySecret)
);
config.accountMailEnabled = Boolean(isProd && !portfolioDemo && config.accountMail.apiKey && config.accountMail.from);
config.cloudinaryEnabled = Boolean(
  config.cloudinary.cloudName && config.cloudinary.apiKey && config.cloudinary.apiSecret
);

// Explicit, independent credentials for the isolated shopper OAuth flow.
const pg = {
  clientId:process.env.PORTFOLIO_GOOGLE_CLIENT_ID,
  clientSecret:process.env.PORTFOLIO_GOOGLE_CLIENT_SECRET,
  identityKey:process.env.PORTFOLIO_GOOGLE_IDENTITY_KEY,
  redirectUri:process.env.PORTFOLIO_GOOGLE_REDIRECT_URI
};
let validGoogleCallback=false;
try {
  const u = new URL(pg.redirectUri);
  validGoogleCallback = u.protocol === 'https:' && !u.username && !u.password && !u.search && !u.hash &&
    u.pathname === '/api/auth/shopper/google/callback' && config.clientUrls.includes(u.origin);
}catch {}
config.portfolioGoogle = portfolioDemo && /^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(pg.clientId||'') &&
  !!pg.clientSecret && Buffer.byteLength(pg.identityKey||'')>=32 && validGoogleCallback ? pg : null;

const validate = () => {
  const problems = [...portfolioDatabaseProblems(config),...liveStoreProblems(config)];
  if (!config.mongoUri) problems.push('MONGODB_URI is missing');
  if (!config.jwtSecret) problems.push('JWT_SECRET is missing');
  else if (isProd && (config.jwtSecret.length < 32 || /change_this/i.test(config.jwtSecret))) {
    problems.push('JWT_SECRET must be a random string of 32+ characters in production');
  }
  if (isProd && config.clientUrls.every((u) => u.includes('localhost'))) {
    console.warn('⚠️  CLIENT_URL is not set. Set it to your real website URL in production.');
  }
  if (problems.length) {
    console.error('\n❌ Configuration problems:\n - ' + problems.join('\n - ') + '\n');
    process.exit(1);
  }
};

module.exports = { config, validate };
