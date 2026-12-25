// Real store-mode regression, restricted to a disposable loopback DB/demo.
const assert = require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const origin=new URL(process.argv[2]||'http://127.0.0.1:5183');
assert(['127.0.0.1','localhost'].includes(origin.hostname)&&origin.protocol==='http:');
const password='Local-Disposable-QA-Only42!';
async function req(path,{data,status=200,token,method=data?'POST':'GET'}={}){
 const r=await fetch(new URL(path,origin),{method,headers:{...(data?{'content-type':'application/json'}:{}),...(token?{authorization:'Bearer '+token}:{})},...(data?{body:JSON.stringify(data)}:{})});
 const b=await r.json();assert.equal(r.status,status,path+' '+(b.message||''));return b;
}
(async()=>{
 const cfg=await req('/api/config');assert(!cfg.portfolioDemo);assert.equal(cfg.razorpayEnabled,false);
 await req('/api/auth/demo',{data:{},status:404});
 const p=(await req('/api/products?pagination=cursor&search=SET-001')).products[0];assert(p.stock>0);
 const a=await req('/api/auth/register',{status:201,data:{name:'Disposable Smoke Shopper',email:'shopper-'+randomUUID()+'@example.test',password}});
 await req('/api/auth/login',{status:200,data:{email:a.user.email,password}});
 const q=(await req('/api/orders/quote',{token:a.token,data:{items:[{productId:p._id,quantity:1}],paymentMethod:'cod'}}));
 const purchase=(await req('/api/orders/checkout',{token:a.token,status:201,data:{items:[{productId:p._id,quantity:1}],paymentMethod:'cod',checkoutKey:randomUUID(),expectedTotal:q.totalAmount,shippingAddress:{name:'Fictional QA',phone:'9000000000',street:'123 Fictional Street',city:'Demo City',state:'Andhra Pradesh',pincode:'522201'}}})).order;
 assert(purchase.stockDeducted);assert.equal(purchase.subtotal,p.price);
 assert.equal((await req('/api/products/'+p._id)).product.stock,p.stock-1);
 const owner=await req('/api/auth/login',{data:{email:'owner@example.test',password}});
 assert.equal(owner.user.role,'admin');
 const order=await req('/api/admin/orders/'+purchase._id,{token:owner.token});
 assert.equal(order.order._id,purchase._id);
 await req('/api/admin/stats',{token:a.token,status:403});
 await req('/api/orders/'+purchase._id+'/cancel',{token:a.token,data:{reason:'QA only'}});
 assert.equal((await req('/api/products/'+p._id)).product.stock,p.stock);
 console.log('PASS private mode: regular registration/login, real local stock deduction and restoration, admin order lookup, customer/admin authorization and checkout cancellation');
})().catch(e=>{console.error(e);process.exitCode=1});
