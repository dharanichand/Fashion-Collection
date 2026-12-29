// Smoke-tests only a deployment that explicitly identifies itself as a portfolio.
// Guest sessions/orders expire within two hours; registered shopper accounts/orders within seven days.
const assert = require('node:assert/strict');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:5182');
assert(origin.protocol === 'https:' || ['127.0.0.1', 'localhost'].includes(origin.hostname));
async function request(path,{data,token,status=200,method=data?'POST':'GET'}={}) {
  const r = await fetch(new URL(path,origin), {
    method, redirect:'error', signal:AbortSignal.timeout(120000),
    headers:{...(data?{'content-type':'application/json'}:{}),...(token?{authorization:'Bearer '+token}:{})},
    ...(data?{body:JSON.stringify(data)}:{})
  });
  const body=await r.json(); assert.equal(r.status,status,path+' '+(body.message||'')); return body;
}
(async()=>{
 const cfg=await request('/api/config');
 assert(cfg.portfolioDemo===true,'Not the safe public demo; no writes attempted');
 assert.equal(cfg.razorpayEnabled,false); assert.equal(cfg.uploadEnabled,false); assert.equal(cfg.googleClientId,null); assert.equal(cfg.shopperGoogleEnabled,false);
 assert.equal(cfg.store.phone,''); assert.equal(cfg.store.email,'');
 assert((await request('/api/health')).success);
 const all = [], imagePaths = new Set();
 let cursor;
 do {
  const page=await request('/api/products?pagination=cursor&limit=24'+(cursor?'&cursor='+encodeURIComponent(cursor):''));
  assert.equal(page.pagination.mode,'cursor'); assert(!('total' in page.pagination)); all.push(...page.products);
  cursor=page.pagination.hasMore?page.pagination.nextCursor:null;
 } while(cursor);
 assert(all.length>24); assert.equal(new Set(all.map(p=>p._id)).size,all.length);
 assert.equal(new Set(all.map(p=>p.sku)).size,all.length);
 for(const p of all) { assert(p.price>0); assert(p.stock>=0); assert(p.images?.[0]?.url.startsWith('/'));imagePaths.add(p.images[0].url); }
 for(const path of imagePaths) {
  const r=await fetch(new URL(path,origin),{redirect:'error',signal:AbortSignal.timeout(20000)});
  assert.equal(r.status,200,path); assert.match(r.headers.get('content-type'),/^image\//); assert((await r.arrayBuffer()).byteLength>1000);
 }
 for(const cat of cfg.categories){
   const q=await request('/api/products?pagination=cursor&category='+encodeURIComponent(cat.value));
   assert(q.products.length>0,cat.value);assert(q.products.every(p=>p.category===cat.value));
 }
 assert(all.some(p=>p.stock===0));
 const product=all.find(p=>p.stock>1);
 const sku=await request('/api/products?pagination=cursor&search='+encodeURIComponent(product.sku));
 assert.equal(sku.products[0]._id,product._id);
 const sorted=await request('/api/products?pagination=cursor&sort=price-low');
 assert(sorted.products.every((p,i)=>!i||p.price>=sorted.products[i-1].price));
 await request('/api/auth/register',{data:{name:'Fictional Name',email:'test@example.test',password:'test-password-only'},status:403});
 // Server assigns the only sign-in ID; never submit personal data or a reused password.
 const password='FreshFixtureOnly-'+require('crypto').randomUUID();
 await request('/api/auth/shopper/register',{data:{password,email:'blocked@example.invalid'},status:400});
 const registered=await request('/api/auth/shopper/register',{data:{password},status:201});
 assert.match(registered.user.shopperHandle,/^shopper-[0-9a-f]{12}$/);
 assert(registered.user.email===registered.user.shopperHandle+'@example.test');
 assert.equal(registered.user.role,'user');assert.equal(registered.user.phone,undefined);
 await request('/api/auth/logout',{token:registered.token,data:{}});
 await request('/api/auth/shopper/login',{data:{handle:registered.user.shopperHandle,password:'WrongPasswordFixture42!'},status:401});
 const returning=await request('/api/auth/shopper/login',{data:{handle:registered.user.shopperHandle,password}});
 assert.equal(returning.user.id,registered.user.id);
 assert.match(registered.recoveryCode,/^[A-Za-z0-9_-]{43}$/);
 const nextPassword='New-'+require('crypto').randomUUID();
 const reset=await request('/api/auth/shopper/recover',{data:{handle:registered.user.shopperHandle,recoveryCode:registered.recoveryCode,newPassword:nextPassword}});
 assert.match(reset.recoveryCode,/^[A-Za-z0-9_-]{43}$/);assert.notEqual(reset.recoveryCode,registered.recoveryCode);
 await request('/api/auth/profile',{token:returning.token,status:401});
 await request('/api/auth/shopper/recover',{data:{handle:registered.user.shopperHandle,recoveryCode:registered.recoveryCode,newPassword:nextPassword},status:401});
 const recovered=await request('/api/auth/shopper/login',{data:{handle:registered.user.shopperHandle,password:nextPassword}});
 assert.equal(recovered.user.id,registered.user.id);
 await request('/api/auth/logout',{token:recovered.token,data:{}});

 await request('/api/admin/stats',{status:401});
 const a=await request('/api/auth/demo',{data:{},status:201});
 const b=await request('/api/auth/demo',{data:{},status:201});
 assert.notEqual(a.user.id,b.user.id);
 assert(a.user.email.endsWith('@example.test'));
 await request('/api/admin/stats',{token:a.token,status:403});
 await request('/api/auth/profile',{method:'PUT',token:a.token,data:{name:'Fictional visitor'},status:403});
 await request('/api/products/'+product._id+'/reviews',{token:a.token,data:{rating:5,comment:'synthetic'},status:403});
 const items=[{productId:product._id,quantity:1,price:1}];
 await request('/api/orders/checkout',{data:{items,paymentMethod:'razorpay'},token:a.token,status:400});
 const quote=await request('/api/orders/quote',{data:{items,paymentMethod:'cod'},token:a.token});
 const order=(await request('/api/orders/checkout',{data:{items,paymentMethod:'cod',shippingAddress:{name:'Fictional attempt',phone:'0000000000'},notes:'Fictional free-text attempt'},token:a.token,status:201})).order;
 assert.equal(order.subtotal,product.price);assert.equal(order.totalAmount,quote.totalAmount);
 assert.equal(order.shippingAddress.name,'Demo Shopper'); assert.equal(order.notes,undefined);assert.equal(order.stockDeducted,undefined);
 assert(new Date(order.demoExpiresAt)>new Date()); assert((await request('/api/orders/mine',{token:a.token})).orders.some(o=>o._id===order._id));
 assert.equal((await request('/api/orders/mine',{token:b.token})).orders.length,0);
 await request('/api/orders/'+order._id,{token:b.token,status:404});
 await request('/api/orders/'+order._id+'/cancel',{token:b.token,data:{},status:404});
 const cancelled=(await request('/api/orders/'+order._id+'/cancel',{token:a.token,data:{reason:'Fictional text intentionally ignored'}})).order;
 assert.equal(cancelled.orderStatus,'cancelled'); assert.equal(cancelled.cancelReason,undefined);
 const finalStock=(await request('/api/products/'+product._id)).product.stock; assert.equal(finalStock,product.stock);
 console.log(JSON.stringify({result:'PASS',origin:origin.origin,products:all.length,localImages:imagePaths.size,categories:cfg.categories.length,checks:['health','private scoped guest sessions','pseudonymous account registration and return sign-in','one-use password recovery and old session revocation','all images HTTP 200','cursor continuation no duplicates','all categories populated','SKU search','price sort','out-of-stock','no real-account registration','unauthorized admin 401/403','real profile/review disabled','no real payment checkout','server-calculated prices','PII fields stripped','order history','cross-account read/cancel denied','cancellation','shared demo stock stable']}));
})().catch(e=>{console.error(e);process.exitCode=1});
