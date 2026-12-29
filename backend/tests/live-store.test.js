const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {liveStoreProblems,initializeLiveStoreNamespace,serviceablePincode}=require('../config/liveStore');
const dbName='fashion_store_2026_v1';
function cfg(){return {
 isProd:true,portfolioDemo:false,mongoUri:'mongodb://127.0.0.1:1/'+dbName,
 liveStore:{confirmed:true,database:dbName,explicitMongoUri:true,fulfillmentConfirmed:true,codConfirmed:true,pincodes:['522201']},
 clientUrls:['https://store.fixture.net'],store:{name:'Fixture shop',address:'Fictional delivery street',email:'fixture@fixture.net',phone:'9000000000',returnDays:7},
 shipping:{charge:79,freeAbove:999},cod:{enabled:true,fee:0,maxAmount:10000},razorpay:{},razorpayEnabled:false,accountMailEnabled:true,accountMail:{from:'fixture@fixture.net',apiKey:'fictional_unit_api_key'},cloudinary:{},cloudinaryEnabled:false
};}
test('safe real store requires explicit isolated namespace, actual seller details, serviceability and approved payment method',()=>{
 const c=cfg();assert.deepEqual(liveStoreProblems(c),[]);assert.equal(serviceablePincode(c,'522201'),true);assert.equal(serviceablePincode(c,'500001'),false);
 assert.match(liveStoreProblems({...c,liveStore:{...c.liveStore,confirmed:false}}).join(),/LIVE_STORE_CONFIRMED/);
 assert.match(liveStoreProblems({...c,mongoUri:'mongodb://localhost/foreign'}).join(),/MONGODB_URI/);
 assert.match(liveStoreProblems({...c,portfolioDemo:true}).join(),/forbidden/);
 assert.match(liveStoreProblems({...c,isProd:false}).join(),/forbidden/);
 assert.match(liveStoreProblems({...c,clientUrls:['http://localhost:5000']}).join(),/HTTPS/);
 assert.match(liveStoreProblems({...c,store:{...c.store,phone:'',address:''}}).join(),/merchant/);
 assert.match(liveStoreProblems({...c,liveStore:{...c.liveStore,pincodes:['x']}}).join(),/pincodes/);
 assert.match(liveStoreProblems({...c,liveStore:{...c.liveStore,codConfirmed:false}}).join(),/COD/);
 assert.match(liveStoreProblems({...c,cod:{...c.cod,enabled:false}}).join(),/payment method/);
 assert.match(liveStoreProblems({...c,razorpay:{keyId:'rzp_test_fixture',keySecret:'x',webhookSecret:'x'}}).join(),/live Razorpay/);
 assert.match(liveStoreProblems({...c,shipping:{charge:-100,freeAbove:999}}).join(),/shipping/);
});
test('production entrypoint does not silently fall back to legacy MongoURI or allow unconfirmed real store',()=>{
 const r=spawnSync(process.execPath,[require('node:path').resolve(__dirname,'../server.js')],{
   env:{PATH:process.env.PATH,NODE_ENV:'production',PORTFOLIO_DEMO:'false',MONGO_URI:'mongodb://localhost:1/other',JWT_SECRET:'fixture_not_a_real_key_1234567890'},
   encoding:'utf8',timeout:10000});
 assert.equal(r.status,1);assert.match(r.stderr,/LIVE_STORE_CONFIRMED/);assert.doesNotMatch(r.stderr+r.stdout,/MongoDB connection error|API on port|fixture_not_a_real_key/);
});
test('namespace guard refuses nonempty unknown and standalone before writing, supports restart',async()=>{
 let collections=[{name:'users'}],marker=null,writes=0,replica=true;
 const db={databaseName:dbName,command:async()=>replica?{setName:'rs0'}:{},collection:name=>{
   assert.equal(name,'live_store_namespace');return {findOne:async()=>marker,insertOne:async m=>{writes++;marker=m;}}
 },listCollections:()=>({toArray:async()=>collections})};
 await assert.rejects(initializeLiveStoreNamespace(db,cfg()),{name:'LiveStoreNamespaceError'});assert.equal(writes,0);
 collections=[];replica=false;
 await assert.rejects(initializeLiveStoreNamespace(db,cfg()),{name:'LiveStoreNamespaceError'});assert.equal(writes,0);
 replica=true;await initializeLiveStoreNamespace(db,cfg());assert.equal(writes,1);
 await initializeLiveStoreNamespace(db,cfg());assert.equal(writes,1);assert.equal(marker.kind,'fashion-real-store');
 marker={...marker,kind:'fictional-fashion-portfolio'};await assert.rejects(initializeLiveStoreNamespace(db,cfg()),{name:'LiveStoreNamespaceError'});
});
