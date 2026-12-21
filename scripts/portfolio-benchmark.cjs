const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const {catalogueOptions, buildFindQuery, buildBrowseWindows, encodeCursor, parseCursor, LIST_FIELDS} = require('../backend/lib/catalogue');
const elapsed = async fn => {
  const start = performance.now();
  const value = await fn();
  return {ms:performance.now()-start,value};
};
const round = n => Math.round(n*10)/10;
const distribution = times => {
  const sorted = times.slice().sort((a,b)=>a-b);
  return { medianMs:round(sorted[Math.ceil(sorted.length*0.50)-1]), p95Ms:round(sorted[Math.ceil(sorted.length*0.95)-1]) };
};
async function benchmark(Product, total, base) {
  assert(total>1000,'Set PORTFOLIO_DEMO_ROWS to at least 1000.');
  const samples=20, limit=24, offset=Math.floor(total*.90/limit)*limit;
  const options=catalogueOptions({limit:String(limit),sort:'newest'});
  const sort={createdAt:-1,_id:-1};
  const projection=Object.fromEntries(LIST_FIELDS.split(' ').map(k=>[k,1]));
  projection.createdAt=1;
  const common=buildFindQuery(options,'browse',null);
  const collection=Product.collection;
  const boundary=await collection.find(common,{sort,projection:{_id:1,createdAt:1}}).skip(offset-1).limit(1).next();
  const cursor=encodeCursor(boundary,'browse',options);
  const windows=buildBrowseWindows(options,parseCursor(cursor,options));
  const makeOffset=()=>collection.find(common,{sort,projection}).skip(offset).limit(limit);
  const readWindows=async (collectPlans=false)=>{
    const rows=[]; const stats={totalKeysExamined:0,totalDocsExamined:0};
    for(const window of windows){
      const query=collection.find(window,{sort,projection}).limit(limit+1-rows.length);
      if(collectPlans){
        const {executionStats}=await query.explain('executionStats');
        stats.totalKeysExamined+=executionStats.totalKeysExamined;
        stats.totalDocsExamined+=executionStats.totalDocsExamined;
      }
      rows.push(...await query.toArray());
      if(rows.length===limit+1)break;
    }
    return {rows,executionStats:stats};
  };
  const [a,{rows:b}]=await Promise.all([makeOffset().toArray(),readWindows()]);
  assert.deepEqual(a.map(x=>String(x._id)),b.slice(0,limit).map(x=>String(x._id)));
  const explainOffset=await makeOffset().explain('executionStats');
  const explainCursor=await readWindows(true);
  const times={offset:[],cursor:[],httpCursor:[]};
  for(let i=0;i<samples;i++){
    for(const k of i%2?['offset','cursor']:['cursor','offset']){
      const x=await elapsed(()=> k==='offset'?makeOffset().toArray():readWindows());
      times[k].push(x.ms);
    }
    const http=await elapsed(async ()=>{
      const res=await fetch(base+'/api/products?pagination=cursor&limit='+limit+'&cursor='+encodeURIComponent(cursor));
      assert.equal(res.status,200);
      return res.json();
    });
    assert.deepEqual(a.map(x=>String(x._id)),http.value.products.map(x=>x._id));
    assert.equal('total' in http.value.pagination,false);
    times.httpCursor.push(http.ms);
  }
  return {event:'portfolio-benchmark',dataset:total,depthOffset:offset,pageSize:limit,samples,
    offset:{...distribution(times.offset),keysExamined:explainOffset.executionStats.totalKeysExamined,docsExamined:explainOffset.executionStats.totalDocsExamined},
    cursor:{...distribution(times.cursor),keysExamined:explainCursor.executionStats.totalKeysExamined,docsExamined:explainCursor.executionStats.totalDocsExamined},
    localHttpCursor:distribution(times.httpCursor)};
}
module.exports={benchmark};
