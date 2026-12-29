// Loopback-only public portfolio for browser regression; never reads a production URI.
const path=require('node:path'),os=require('node:os'),fs=require('node:fs'),crypto=require('node:crypto');
const {MongoMemoryReplSet}=require('../backend/node_modules/mongodb-memory-server');
const mongoose=require('../backend/node_modules/mongoose');
let mongo,server,dir;
async function stop(){if(server)await new Promise(r=>server.close(r));await mongoose.disconnect();if(mongo)await mongo.stop();if(dir)fs.rmSync(dir,{recursive:true,force:true})}
async function run(){
 const port=Number(process.env.FASHION_DISPOSABLE_PORT||5189);
 if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid local port');
 dir=fs.mkdtempSync(path.join(os.tmpdir(),'fashion-disposable-'));
 process.chdir(dir);
 for(const key of Object.keys(process.env))if(/^(RAZORPAY_|PORTFOLIO_GOOGLE_|GOOGLE_CLIENT_ID|CLOUDINARY_|STORE_(PHONE|WHATSAPP|EMAIL|ADDRESS|INSTAGRAM|FACEBOOK)$)/.test(key))delete process.env[key];
 mongo=await MongoMemoryReplSet.create({replSet:{count:1,ip:'127.0.0.1',args:['--nounixsocket','--setParameter','diagnosticDataCollectionEnabled=false']}});
 Object.assign(process.env,{PORTFOLIO_DEMO:'true',PORTFOLIO_DB_NAME:'fashion_collections_portfolio_2026_tmp',NODE_ENV:'production',PORT:String(port),CLIENT_URL:'http://127.0.0.1:'+port,MONGODB_URI:mongo.getUri('fashion_collections_portfolio_2026_tmp'),JWT_SECRET:crypto.randomBytes(32).toString('hex')});
 const app=require('../backend/server');
 await require('../backend/config/db')();
 for(const name of ['Product','User','Order','StockMovement','PaymentEvent'])await require('../backend/models/'+name).init();
 await require('../backend/utils/seedPortfolio')();
 server=app.listen(port,'127.0.0.1',()=>console.log('DISPOSABLE READY '+port));
 for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>stop().then(()=>process.exit(0)));
}
run().catch(async e=>{console.error(e);await stop();process.exitCode=1});
