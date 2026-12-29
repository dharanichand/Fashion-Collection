// Separate private-store activation from the public fictional portfolio.
// This does not create a merchant account, arrange delivery, or enable providers.
const { uriDatabaseName } = require('./portfolioDatabase');
const liveName = /^fashion_store_[0-9]{4}_[a-z0-9]+(?:_[a-z0-9]+)*$/;
const properOrigin = value => {
  try { const u = new URL(value); return u.protocol === 'https:' && u.origin === value && !u.username && !u.password && !u.hostname.endsWith('.invalid') && u.hostname !== 'localhost'; }
  catch { return false; }
};
const validMoney = value => Number.isFinite(value) && value >= 0 && value <= 1_000_000 && Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;
const nonPlaceholder = value => typeof value === 'string' && value.trim().length > 0 && !/placeholder|your_|example\.(test|invalid|com)|change_this/i.test(value);
function liveStoreProblems(config) {
  const p=[];
  if (config.portfolioDemo) {
    if(config.liveStore?.confirmed || config.liveStore?.database !== undefined) p.push('Live-store configuration is forbidden in portfolio mode');
    return p;
  }
  if (!config.isProd) {
    if(config.liveStore?.confirmed || config.liveStore?.database !== undefined || uriDatabaseName(config.mongoUri)?.startsWith('fashion_store_')) p.push('Live-store database configuration is forbidden outside production');
    return p;
  }
  const live=config.liveStore||{}, db=live.database;
  if (!live.confirmed) p.push('Set LIVE_STORE_CONFIRMED only after merchant, privacy, tax and fulfillment readiness have been reviewed');
  if (!db || Buffer.byteLength(db)>38 || !liveName.test(db)) p.push('LIVE_STORE_DB_NAME must be a separate versioned fashion_store_<year>_<release> namespace');
  if (uriDatabaseName(config.mongoUri)!==db || !config.mongoUri || !live.explicitMongoUri) p.push('MONGODB_URI must explicitly name LIVE_STORE_DB_NAME');
  if (!config.clientUrls.length || !config.clientUrls.every(properOrigin)) p.push('CLIENT_URL must list only explicit HTTPS origins');
  if (!nonPlaceholder(config.store.name) || !nonPlaceholder(config.store.address) || !nonPlaceholder(config.store.email) ||
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(config.store.email) || !/^(\+?91)?[6-9]\d{9}$/.test(config.store.phone||'')) {
    p.push('Verified merchant name, address, public support email and phone are required');
  }
  if(!live.fulfillmentConfirmed || !Array.isArray(live.pincodes) || !live.pincodes.length || live.pincodes.length>5000 || !live.pincodes.every(v=>/^[1-9]\d{5}$/.test(v))) {
    p.push('Confirm real fulfillment capability and supply the allowed delivery pincodes');
  }
  if (!validMoney(config.shipping.charge)||!validMoney(config.shipping.freeAbove)||!validMoney(config.cod.fee)||!validMoney(config.cod.maxAmount)||
      !Number.isInteger(config.store.returnDays)||config.store.returnDays<1||config.store.returnDays>90) p.push('Invalid live shipping, COD or returns configuration');
  const r=config.razorpay;
  if (r.keyId||r.keySecret||r.webhookSecret) {
    if(!/^rzp_live_[A-Za-z0-9]+$/.test(r.keyId||'') || !nonPlaceholder(r.keySecret) || !nonPlaceholder(r.webhookSecret) || r.webhookSecret.length<20 || r.keySecret===r.webhookSecret) p.push('Real online payment requires live Razorpay keys and an independent webhook secret');
  }
  if(config.cod.enabled&&!live.codConfirmed) p.push('COD must be explicitly approved and fulfilled by a real carrier');
  if(!config.cod.enabled&&!config.razorpayEnabled) p.push('Configure at least one supported real payment method before activating live ordering');
  if(!config.accountMailEnabled || !nonPlaceholder(config.accountMail?.apiKey)||!nonPlaceholder(config.accountMail?.from)||! /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(config.accountMail?.from||''))p.push('Real-store signup and password recovery require a verified transactional mail sender');
  if(config.googleClientId&&!/^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(config.googleClientId))p.push('Google client ID must be an authorized web OAuth client');
  if(config.cloudinaryEnabled===false && Object.values(config.cloudinary).some(Boolean)) p.push('Cloudinary configuration is incomplete');
  return p;
}
function assertLiveStore(config){const problems=liveStoreProblems(config);if(problems.length)throw new Error(problems.join('; '));}
const markerCollection='live_store_namespace';
const markerId='fashion-live-store-v1';
class LiveStoreNamespaceError extends Error {
  constructor(){ super('Unrecognized live-store namespace or unsupported MongoDB topology');this.name='LiveStoreNamespaceError'; }
}
async function initializeLiveStoreNamespace(db,config){
  assertLiveStore(config);
  if(!config.isProd||config.portfolioDemo||db.databaseName!==config.liveStore.database)throw new LiveStoreNamespaceError();
  // Reject standalone MongoDB before creating even the marker.
  const hello=await db.command({hello:1});
  if(!hello.setName&&hello.msg!=='isdbgrid')throw new LiveStoreNamespaceError();
  const expected={_id:markerId,namespace:db.databaseName,kind:'fashion-real-store',version:1};
  const check=async()=>{
    const marker=await db.collection(markerCollection).findOne({_id:markerId},{projection:{namespace:1,kind:1,version:1}});
    if(!marker)return false;
    if(marker.namespace!==expected.namespace||marker.kind!==expected.kind||marker.version!==1)throw new LiveStoreNamespaceError();
    return true;
  };
  if(await check())return;
  const collections=await db.listCollections({},{nameOnly:true}).toArray();
  if(collections.length){if(await check())return;throw new LiveStoreNamespaceError();}
  try{await db.collection(markerCollection).insertOne(expected);}
  catch(e){if(e.code!==11000||!(await check()))throw e;}
}
function serviceablePincode(config,pincode){
  return !config.isProd || config.portfolioDemo || config.liveStore.pincodes.includes(pincode);
}
module.exports={liveStoreProblems,assertLiveStore,initializeLiveStoreNamespace,serviceablePincode};
