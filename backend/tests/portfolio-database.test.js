const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { portfolioDatabaseProblems, assertPortfolioDatabase } = require('../config/portfolioDatabase');

const name = 'fashion_collections_portfolio_2026_v3';
const maxName = 'fashion_collections_portfolio_2026_v30';
const overlong = 'fashion_collections_portfolio_2026_v300';
const previousOverlong = 'fashion_collections_portfolio_2026_v2_20261227';
const legacy = 'fashion_collections_portfolio_2026';
const uri = db => 'mongodb+srv://fixture-user:dummy-password@fashion.example.invalid/' + db + '?authSource=admin&retryWrites=true&w=majority';
const cfg = (portfolioDb, mongoUri, portfolioDemo=true) => ({ portfolioDemo, portfolioDb, mongoUri });

test('only explicit versioned demo names with matching URI database are accepted', () => {
  assert.equal(Buffer.byteLength(name),37);
  assert.equal(Buffer.byteLength(maxName),38);
  assert.equal(Buffer.byteLength(overlong),39);
  assert.deepEqual(portfolioDatabaseProblems(cfg(name,uri(name))),[]);
  assert.deepEqual(portfolioDatabaseProblems(cfg(maxName,uri(maxName))),[]);
  for (const bad of [overlong,previousOverlong]) {
    assert.throws(()=>assertPortfolioDatabase(cfg(bad,uri(bad))),/38 bytes maximum for Atlas Free/);
  }
  assert.deepEqual(portfolioDatabaseProblems(cfg(name,'mongodb://localhost:27017,localhost:27018/'+name+'?replicaSet=rs0')),[]);
  for (const bad of [undefined,'','admin','test',legacy,'fcaa_demo_portfolio_v2','snapattend_demo_portfolio_v2',
    'fashion_collections_portfolio_2026_UPPER', 'fashion_collections_portfolio_2026_v2.bad',
    'fashion_collections_portfolio_2026_v2\n','fashion_collections_portfolio_2026_'+'x'.repeat(64)]) {
    assert.throws(()=>assertPortfolioDatabase(cfg(bad, uri(bad ?? ''))), /PORTFOLIO_DB_NAME/, String(bad));
  }
  for (const wrongUri of [undefined,uri(''),uri(legacy),uri('admin'),uri('other'), 'mongodb://localhost:27017?dbName='+name]) {
    assert.throws(()=>assertPortfolioDatabase(cfg(name,wrongUri)),/MONGODB_URI/);
  }
});

test('private mode cannot silently use reserved demo namespaces or configuration', () => {
  assert.deepEqual(portfolioDatabaseProblems(cfg(undefined,uri('private_shop'),false)),[]);
  assert.throws(()=>assertPortfolioDatabase(cfg(name,uri('private_shop'),false)),/forbidden/);
  assert.throws(()=>assertPortfolioDatabase(cfg(undefined,uri(legacy),false)),/forbidden/);
  assert.throws(()=>assertPortfolioDatabase(cfg(undefined,uri(name),false)),/forbidden/);
  assert.throws(()=>assertPortfolioDatabase(cfg(undefined,uri('fashion%5Fcollections%5Fportfolio%5F2026%5Fv2'),false)),/forbidden/);
});

test('production server exits before a MongoDB connection on unsafe demo configuration', () => {
  const workdir = fs.mkdtempSync(path.join(os.tmpdir(),'fc-namespace-unit-'));
  const base = { PATH: process.env.PATH, NODE_ENV:'production', PORTFOLIO_DEMO:'true', JWT_SECRET:'fictional_test_secret_1234567890abcdef',
    MONGODB_URI:'mongodb://127.0.0.1:1/'+name+'?serverSelectionTimeoutMS=10000', CLIENT_URL:'http://127.0.0.1:5189' };
  try {
    for (const env of [
      base,
      {...base,PORTFOLIO_DB_NAME:legacy},
      {...base,PORTFOLIO_DB_NAME:overlong,MONGODB_URI:'mongodb://127.0.0.1:1/'+overlong},
      {...base,PORTFOLIO_DB_NAME:previousOverlong,MONGODB_URI:'mongodb://127.0.0.1:1/'+previousOverlong},
      {...base,PORTFOLIO_DB_NAME:name,MONGODB_URI:'mongodb://127.0.0.1:1/'+legacy},
      {...base,PORTFOLIO_DB_NAME:name,MONGODB_URI:'',MONGO_URI:base.MONGODB_URI},
      {...base,PORTFOLIO_DB_NAME:name,PORTFOLIO_DEMO:'false'},
    ]) {
      const result = spawnSync(process.execPath,[path.resolve(__dirname,'../server.js')],{cwd:workdir,env,encoding:'utf8',timeout:15000});
      assert.equal(result.status,1,JSON.stringify({error:result.error?.message,signal:result.signal,stderr:result.stderr}));
      assert.match(result.stderr,/Configuration problems|Portfolio database configuration is forbidden/);
      assert.doesNotMatch(result.stdout+result.stderr,/MongoDB connection error|MongoDB connected|API on port|fictional_test_secret/);
    }
  } finally { fs.rmSync(workdir,{recursive:true,force:true}); }
});

test('namespace preflight uses only marker and collection metadata, rejects existing unclassified collections', async () => {
  const { initializePortfolioNamespace, assertInitializedPortfolioNamespace } = require('../config/portfolioNamespace');
  const config=cfg(name,uri(name));
  let writes=0, marker=null, collections=[{name:'users',type:'collection'}];
  const db={
    databaseName:name,
    collection(collectionName) {
      assert.equal(collectionName,'portfolio_namespace');
      return {
        async findOne(filter) { assert.equal(filter._id,'fashion-portfolio-namespace-v1'); return marker; },
        async insertOne(value) { writes++; marker=value; },
      };
    },
    listCollections(filter,options) {
      assert.deepEqual(filter,{}); assert.equal(options.nameOnly,true);
      return {toArray:async()=>collections};
    }
  };
  let stages=[];
  await assert.rejects(initializePortfolioNamespace(db,config,stage=>stages.push(stage)),{name:'PortfolioNamespaceError'});
  assert.deepEqual(stages,['namespace-marker-read','namespace-collection-list','namespace-marker-reread']);
  assert.equal(writes,0);
  collections=[];
  stages=[];
  await initializePortfolioNamespace(db,config,stage=>stages.push(stage));
  assert.deepEqual(stages,['namespace-marker-read','namespace-collection-list','namespace-marker-write']);
  assert.equal(writes,1);
  assert.equal(marker.namespace,name);
  await assertInitializedPortfolioNamespace(db,config);
  await initializePortfolioNamespace(db,config);
  assert.equal(writes,1);
  marker={...marker,kind:'unknown'};
  await assert.rejects(initializePortfolioNamespace(db,config),{name:'PortfolioNamespaceError'});
  await assert.rejects(assertInitializedPortfolioNamespace(db,config),{name:'PortfolioNamespaceError'});
  assert.equal(writes,1);
});
