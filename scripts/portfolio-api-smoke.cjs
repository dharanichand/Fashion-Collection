// Functional smoke checks against the local-only disposable portfolio demo.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const base = new URL(process.env.PORTFOLIO_SMOKE_ORIGIN || 'http://127.0.0.1:5180');
assert(['127.0.0.1','localhost','[::1]'].includes(base.hostname) && base.protocol === 'http:',
  'Run against the loopback disposable portfolio demo only.');

async function request(path, { data, token, status = 200 } = {}) {
  const response = await fetch(new URL(path, base), {
    redirect:'error',
    method: data ? 'POST' : 'GET',
    headers: { ...(data ? {'content-type':'application/json'} : {}), ...(token ? {authorization:'Bearer '+token} : {}) },
    ...(data ? {body:JSON.stringify(data)} : {})
  });
  const body = await response.json();
  assert.equal(response.status,status,path + ': ' + (body.message || response.statusText));
  return body;
}

(async () => {
  const setting = await request('/api/config');
  assert.equal(setting.cod.enabled,true);
  assert.equal(setting.razorpayEnabled,false);
  const first = await request('/api/products?pagination=cursor&limit=24');
  assert.equal(first.products.length,24);
  assert.equal(first.pagination.mode,'cursor');
  assert.equal('total' in first.pagination,false);
  const next = await request('/api/products?pagination=cursor&limit=24&cursor='+encodeURIComponent(first.pagination.nextCursor));
  assert.equal(new Set([...first.products,...next.products].map(p=>p._id)).size,48);
  const search = await request('/api/products?pagination=cursor&search=DEMO-0');
  assert.equal(search.products.length,1);
  assert.equal(search.products[0].sku,'DEMO-0');
  const product = search.products[0];
  const shopper = await request('/api/auth/register',{status:201,data:{
    name:'Portfolio Smoke Shopper',email:'shopper-'+randomUUID()+'@example.test',password:'LocalShopperSmoke42!'
  }});
  const quote = await request('/api/orders/quote',{token:shopper.token,data:{items:[{productId:product._id,quantity:1}],paymentMethod:'cod'}});
  const purchase = await request('/api/orders/checkout',{status:201,token:shopper.token,data:{
    items:[{productId:product._id,quantity:1}], paymentMethod:'cod', checkoutKey:randomUUID(),expectedTotal:quote.totalAmount,
    shippingAddress:{name:'Portfolio Smoke Shopper',phone:'9000000000',street:'123 Example Test Street',
      city:'Tenali',state:'Andhra Pradesh',pincode:'522201'}
  }});
  assert.equal(purchase.order.paymentMethod,'cod');
  assert.equal(purchase.order.totalAmount,product.price);
  assert((await request('/api/orders/mine',{token:shopper.token})).orders.some(o=>o._id===purchase.order._id));
  const owner = await request('/api/auth/login',{data:{email:'owner@example.test',password:'DemoOwnerOnly42!'}});
  const ownerOrder = await request('/api/admin/orders/'+purchase.order._id,{token:owner.token});
  assert.equal(ownerOrder.order._id,purchase.order._id);
  const restocked = await request('/api/products/'+product._id);
  assert.equal(restocked.product.stock,product.stock-1);
  console.log('PASS: paginated browse, search by SKU, shopper sign-up, COD checkout, stock decrement, shopper history, admin order lookup');
})().catch(error=>{console.error(error);process.exitCode=1;});
