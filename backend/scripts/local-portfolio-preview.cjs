// Local interactive PORTFOLIO preview, not production or provider staging.
// Uses disposable synthetic data and loopback HTTP. No payment/email/Google.
const fs=require('node:fs');
const path=require('node:path');
const {randomBytes}=require('node:crypto');
const http=require('node:http');
const {MongoMemoryReplSet}=require('mongodb-memory-server');
const mongoose=require('mongoose');
const port=4179;
const origin='http://127.0.0.1:'+port;
const namespace='fashion_collections_portfolio_2026_l';
let mongo,server,stopping=false;
async function stop(){
 if(stopping)return;
 stopping=true;
 try{if(server?.listening)await new Promise(resolve=>server.close(resolve));await mongoose.disconnect();}
 finally{await mongo?.stop();}
}
async function main(){
 for(const dir of [process.cwd(),path.join(__dirname,'..')])if(fs.existsSync(path.join(dir,'.env')))throw Error('Use a clean checkout without .env');
 if(!fs.existsSync(path.join(__dirname,'../../frontend/dist/index.html')))throw Error('Run npm run build --prefix frontend first (VITE_API_URL=/api)');
 for(const k of Object.keys(process.env))if(/^(MONGO(?!MS)|PORTFOLIO_|LIVE_STORE_|FULFILLMENT_|COD_|STORE_|RAZORPAY_|GOOGLE_|CLOUDINARY_|CLIENT_URL|RENDER_|JWT_SECRET|SHIPPING_|FREE_SHIPPING_|RETURN_DAYS)/.test(k))delete process.env[k];
 mongo=await MongoMemoryReplSet.create({binary:{version:'7.0.24'},replSet:{count:1,ip:'127.0.0.1',args:['--nounixsocket','--setParameter','diagnosticDataCollectionEnabled=false']}});
 const uri=mongo.getUri(namespace);
 if(!/^mongodb:\/\/127\.0\.0\.1:\d+\//.test(uri))throw Error('Nonloopback database refused');
 Object.assign(process.env,{NODE_ENV:'development',PORTFOLIO_DEMO:'true',PORTFOLIO_DB_NAME:namespace,MONGODB_URI:uri,JWT_SECRET:randomBytes(32).toString('hex'),CLIENT_URL:origin,STORE_NAME:'Fashion Collections — Local Practice Only'});
 // This portfolio preview cannot contact any remote provider on the server.
 global.fetch=async()=>{throw Error('No remote provider requests in local practice')};
 const app=require('../server'),{config}=require('../config/env');
 if(!config.portfolioDemo||config.razorpayEnabled||config.accountMailEnabled||config.portfolioGoogle||config.cloudinaryEnabled)throw Error('No provider may be enabled in this local preview');
 await require('../config/db')();
 await require('../utils/seedPortfolio')();
 server=http.createServer(app);
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve)});
 console.log('LOCAL PRACTICE ONLY: no real payment, shipment or email.');
 console.log('Open '+origin+' in your browser. Use fictional credentials only. Ctrl+C to stop and discard all data.');
 process.once('SIGINT',()=>stop().catch(e=>{console.error(e.name);process.exitCode=1}));
 process.once('SIGTERM',()=>stop().catch(e=>{console.error(e.name);process.exitCode=1}));
}
main().catch(async error=>{console.error(error.message);await stop();process.exitCode=1});
