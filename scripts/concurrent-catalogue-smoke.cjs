// Single-host disposable workload only. Never run against the public deployment.
const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const origin=new URL(process.argv[2]||'http://127.0.0.1:5180');
assert(['localhost','127.0.0.1','::1'].includes(origin.hostname)&&origin.protocol==='http:','Loopback only');
const concurrency=Number(process.env.LOAD_CONCURRENCY||8), count=Number(process.env.LOAD_REQUESTS||120);
assert(Number.isInteger(concurrency)&&concurrency>=1&&concurrency<=32);
assert(Number.isInteger(count)&&count>=1&&count<=2000);
const paths=['/api/products?pagination=cursor&limit=24','/api/products?pagination=cursor&category=rings&sort=price-low','/api/products?pagination=cursor&search=ring','/api/products?pagination=cursor&featured=true'];
(async()=>{
 const health=await fetch(new URL('/api/health',origin));assert(health.ok);
 const timings=[], statuses={};let n=0, failures=0;const start=performance.now();
 await Promise.all(Array.from({length:concurrency},async()=>{while(n<count){
   const i=n++, t=performance.now();let status='error';
   try{const r=await fetch(new URL(paths[i%paths.length],origin),{signal:AbortSignal.timeout(10000)});status=String(r.status);const b=await r.json();if(!r.ok||!Array.isArray(b.products))failures++;}catch(e){failures++;}
   statuses[status]=(statuses[status]||0)+1;timings.push(performance.now()-t);
 }}));
 const elapsed=(performance.now()-start)/1000;timings.sort((a,b)=>a-b);
 const q=p=>Math.round(timings[Math.min(timings.length-1,Math.ceil(timings.length*p)-1)]*10)/10;
 console.log(JSON.stringify({scenario:'Disposable loopback mixed catalogue reads, not production capacity',concurrency,requests:count,failures,statuses,p50ms:q(.50),p95ms:q(.95),p99ms:q(.99),rps:Math.round(count/elapsed*10)/10}));
 assert.equal(failures,0);
})().catch(e=>{console.error(e.message);process.exitCode=1});
