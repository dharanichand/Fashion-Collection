// Actual server entry point, fresh disposable replica set only.
// The legacy and current namespaces share one cluster, just like an isolated
// new database within an existing dedicated Fashion Atlas cluster.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const net = require('node:net');
const { randomBytes } = require('node:crypto');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const { MongoClient } = require('mongoose').mongo;
const legacy = 'fashion_collections_portfolio_2026';
const current = 'fashion_collections_portfolio_2026_v2';
const dirty = 'fashion_collections_portfolio_2026_dirty';
const sleep = ms => new Promise(r=>setTimeout(r,ms));
async function freePort() {
  const server = net.createServer().listen(0,'127.0.0.1');
  await once(server,'listening');
  const port=server.address().port;
  await new Promise(r=>server.close(r));
  return port;
}

test('production portfolio starts with only its scoped readWrite role and never modifies legacy or foreign DBs', { timeout:180000 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'fashion-namespace-'));
  let mongo, client, scopedClient, child;
  const port=await freePort(), origin='http://127.0.0.1:'+port;
  let logs='';
  const password = () => randomBytes(24).toString('hex');
  const rootPassword=password(), appPassword=password(), dirtyPassword=password();
  const scopedUser='fashion-demo-test', dirtyUser='fashion-dirty-test';
  function authenticatedUri(user,pwd,db) {
    return mongo.getUri(db).replace(/^mongodb:\/\//,'mongodb://'+encodeURIComponent(user)+':'+encodeURIComponent(pwd)+'@')+'&authSource=admin';
  }
  async function stop() {
    if (!child || child.exitCode!==null) return;
    child.kill('SIGTERM');
    const exit=once(child,'exit');
    let timer;
    await Promise.race([exit,new Promise((_,reject)=>{ timer=setTimeout(()=>{child.kill('SIGKILL'); reject(Error('server shutdown timed out'));},12000); })]).finally(()=>clearTimeout(timer));
  }
  function launch(namespace, username, pwd) {
    logs='';
    child=spawn(process.execPath,[path.resolve(__dirname,'../server.js')],{cwd:dir,
      env:{PATH:process.env.PATH,NODE_ENV:'production',PORT:String(port),CLIENT_URL:origin,
        PORTFOLIO_DEMO:'true',PORTFOLIO_DB_NAME:namespace,MONGODB_URI:authenticatedUri(username,pwd,namespace),
        JWT_SECRET:randomBytes(32).toString('hex')},stdio:['ignore','pipe','pipe']});
    child.stdout.on('data',data=>logs+=data);child.stderr.on('data',data=>logs+=data);
  }
  async function expectRefusal(namespace, username, pwd, pattern) {
    launch(namespace,username,pwd);
    let refusedTimer;
    const [refusedCode]=await Promise.race([once(child,'exit'),new Promise((_,reject)=>{
      refusedTimer=setTimeout(()=>{child.kill('SIGTERM');reject(Error('database was not promptly refused'));},30000);
    })]).finally(()=>clearTimeout(refusedTimer));
    assert.equal(refusedCode,1,logs);
    assert.match(logs,pattern);
    assert.doesNotMatch(logs,/Portfolio fixtures ready|MongoDB connected|API on port|mongodb(?:\+srv)?:\/\//);
    assert(!logs.includes(pwd),'database password must not be logged');
    assert(!logs.includes(username),'database username must not be logged');
    assert(!logs.includes(namespace),'database namespace must not be logged');
  }
  async function start() {
    launch(current,scopedUser,appPassword);
    for(let i=0;i<200;i++){
      if(child.exitCode!==null)throw Error('server exited: '+logs);
      try{const r=await fetch(origin+'/api/health',{signal:AbortSignal.timeout(500)});if(r.ok)return;}catch{}
      await sleep(200);
    }
    throw Error('server not ready: '+logs);
  }
  try {
    mongo=await MongoMemoryReplSet.create({instanceOpts:[{launchTimeout:60000}],replSet:{count:1,ip:'127.0.0.1',
      auth:{enable:true,customRootName:'fixture-root',customRootPwd:rootPassword,
        extraUsers:[{createUser:scopedUser,pwd:appPassword,database:'admin',roles:[{role:'readWrite',db:current}]},
          {createUser:dirtyUser,pwd:dirtyPassword,database:'admin',roles:[{role:'readWrite',db:dirty}]}]},
      args:['--nounixsocket','--setParameter','diagnosticDataCollectionEnabled=false']}});
    client=await MongoClient.connect(authenticatedUri('fixture-root',rootPassword,legacy));
    const oldProducts=client.db(legacy).collection('products');
    const oldUsers=client.db(legacy).collection('users');
    const foreign=client.db('foreign_demo_only').collection('sentinels');
    await oldProducts.insertOne({sku:'LEGACY-SENTINEL',name:'Fictional legacy catalogue record',price:4321});
    await oldUsers.insertOne({email:'legacy-fixture@example.invalid',role:'user'});
    await foreign.insertOne({marker:'untouched'});
    const beforeOldProducts=await oldProducts.find({}).toArray();
    const beforeOldUsers=await oldUsers.find({}).toArray();
    const beforeForeign=await foreign.find({}).toArray();
    // A name may match the allowlist and its credential may be correctly scoped
    // yet the target is pre-existing and unclassified. Refuse before Mongoose
    // creates even a collection or index; this fixture contains no real data.
    const dirtyDb=client.db(dirty);
    const dirtyUsers=dirtyDb.collection('users');
    await dirtyUsers.insertOne({marker:'unclassified synthetic fixture only'});
    const beforeDirtyUsers=await dirtyUsers.find({}).toArray();
    const beforeDirtyCollections=await dirtyDb.listCollections().toArray();
    await expectRefusal(dirty,dirtyUser,dirtyPassword,/MongoDB connection error: stage=namespace-marker-reread PortfolioNamespaceError/);
    // Wrong credentials fail at raw authentication. Valid credentials for an
    // unrelated namespace connect successfully but cannot read the marker.
    await expectRefusal(current,scopedUser,password(),/MongoDB connection error: stage=raw-client-connect MongoServerError 18 category=authentication/);
    await expectRefusal(current,dirtyUser,dirtyPassword,/MongoDB connection error: stage=namespace-marker-read MongoServerError 13 category=authorization/);
    assert.deepEqual(await dirtyUsers.find({}).toArray(),beforeDirtyUsers);
    assert.deepEqual(await dirtyDb.listCollections().toArray(),beforeDirtyCollections);
    assert.equal((await client.db(current).listCollections().toArray()).length,0);
    scopedClient=await MongoClient.connect(authenticatedUri(scopedUser,appPassword,current));
    // The same least-privilege account the application receives cannot read or
    // write either pre-existing namespace, even on the same physical cluster.
    for (const db of [legacy,'foreign_demo_only']) {
      await assert.rejects(scopedClient.db(db).collection('products').findOne({}), {code:13});
      await assert.rejects(scopedClient.db(db).collection('products').insertOne({sku:'DENIED'}), {code:13});
    }
    await start();
    const config=await (await fetch(origin+'/api/config')).json();
    assert.equal(config.portfolioDemo,true);
    assert.equal(config.razorpayEnabled,false);
    const listing=await (await fetch(origin+'/api/products?limit=48')).json();
    assert(listing.products.length>24);
    assert(!listing.products.some(p=>p.sku==='LEGACY-SENTINEL'));
    const products=client.db(current).collection('products');
    assert.equal(await products.countDocuments(),require('../data/sampleProducts').length);
    const marker=await client.db(current).collection('portfolio_namespace').findOne({_id:'fashion-portfolio-namespace-v1'});
    assert.equal(marker.namespace,current);assert.equal(marker.kind,'fictional-fashion-portfolio');assert.equal(marker.version,1);
    const demoResponse=await fetch(origin+'/api/auth/demo',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
    assert.equal(demoResponse.status,201);
    const demo=await demoResponse.json();
    assert.match(demo.user.email,/@example\.test$/);
    assert.equal(await client.db(current).collection('users').countDocuments(),1);
    // Ordinary restart must preserve same namespace and seed idempotently.
    await stop();
    await start();
    assert.equal(await products.countDocuments(),require('../data/sampleProducts').length);
    assert.equal(await client.db(current).collection('users').countDocuments(),1);
    assert.deepEqual(await client.db(current).collection('portfolio_namespace').findOne({_id:'fashion-portfolio-namespace-v1'}),marker);
    assert.deepEqual(await oldProducts.find({}).toArray(),beforeOldProducts);
    assert.deepEqual(await oldUsers.find({}).toArray(),beforeOldUsers);
    assert.deepEqual(await foreign.find({}).toArray(),beforeForeign);
  } finally {
    try { await stop(); } finally {
      if(scopedClient)await scopedClient.close();
      if(client)await client.close();
      if(mongo)await mongo.stop();
      fs.rmSync(dir,{recursive:true,force:true});
    }
  }
});
