// Runs without a database: covers config, validation, auth guards, pricing rules and security regressions.
process.env.JWT_SECRET = 'test_secret_test_secret_test_secret_123';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/none';
process.env.FREE_SHIPPING_ABOVE = '999';
process.env.SHIPPING_CHARGE = '79';
process.env.COD_MAX_AMOUNT = '5000';

const test = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const app = require('../server');
const Product = require('../models/Product');
const { priceCart } = require('../lib/orders');

test('public config exposes shop settings but no secrets', async () => {
  const res = await request(app).get('/api/config');
  assert.equal(res.status, 200);
  assert.equal(res.body.shipping.freeAbove, 999);
  assert.ok(!JSON.stringify(res.body).includes('test_secret'));
  assert.ok(res.body.categories.length > 5);
});

test('old destructive seed routes are gone', async () => {
  for (const m of ['get', 'post']) {
    const res = await request(app)[m]('/api/products/seed/sample');
    assert.notEqual(res.status, 200);
  }
});

test('admin and order endpoints require login', async () => {
  for (const url of ['/api/admin/stats', '/api/admin/orders', '/api/orders/mine']) {
    assert.equal((await request(app).get(url)).status, 401, url);
  }
  assert.equal((await request(app).post('/api/admin/products').send({})).status, 401);
});

test('a normal user token cannot reach admin routes', async () => {
  const jwt = require('jsonwebtoken');
  const User = require('../models/User');
  const orig = User.findById;
  User.findById = () => ({ select: async () => ({ _id: 'u1', role: 'user' }) });
  const token = jwt.sign({ id: 'u1' }, process.env.JWT_SECRET);
  const res = await request(app).get('/api/admin/stats').set('Authorization', `Bearer ${token}`);
  User.findById = orig;
  assert.equal(res.status, 403);
});

test('login rejects NoSQL-injection payloads', async () => {
  const res = await request(app).post('/api/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } });
  assert.equal(res.status, 400);
});

test('register validates input', async () => {
  const res = await request(app).post('/api/auth/register').send({ name: 'A', email: 'bad', password: '123' });
  assert.equal(res.status, 400);
});

test('unknown api route returns JSON 404', async () => {
  const res = await request(app).get('/api/nope');
  assert.equal(res.status, 404);
  assert.equal(res.body.success, false);
});

test('webhook rejects unsigned requests', async () => {
  const res = await request(app).post('/api/payment/webhook').set('Content-Type', 'application/json').send('{}');
  assert.ok([400, 403, 503].includes(res.status));
});

const fakeProducts = (list) => { Product.find = async () => list; };
const P = (id, price, stock) => ({ _id: { toString: () => id, valueOf: () => id }, name: 'P' + id, price, stock, images: [] });
const ID1 = '64b000000000000000000001', ID2 = '64b000000000000000000002';

test('pricing ignores client values; shipping free above threshold', async () => {
  fakeProducts([P(ID1, 500, 5), P(ID2, 600, 5)]);
  let r = await priceCart([{ productId: ID1, quantity: 1, price: 1 }], 'razorpay');
  assert.deepEqual([r.subtotal, r.shippingCharge, r.totalAmount], [500, 79, 579]);
  r = await priceCart([{ productId: ID1, quantity: 1 }, { productId: ID2, quantity: 1 }], 'razorpay');
  assert.deepEqual([r.subtotal, r.shippingCharge, r.totalAmount], [1100, 0, 1100]);
});

test('pricing merges duplicate lines and blocks over-stock / bad quantities', async () => {
  fakeProducts([P(ID1, 100, 2)]);
  await assert.rejects(priceCart([{ productId: ID1, quantity: 2 }, { productId: ID1, quantity: 1 }], 'razorpay'), /Only 2 left/);
  await assert.rejects(priceCart([{ productId: ID1, quantity: -1 }], 'razorpay'), /Invalid item/);
  await assert.rejects(priceCart([{ productId: 'abc', quantity: 1 }], 'razorpay'), /Invalid item/);
  await assert.rejects(priceCart([], 'razorpay'), /empty/);
});

test('COD limit is enforced', async () => {
  fakeProducts([P(ID1, 6000, 5)]);
  await assert.rejects(priceCart([{ productId: ID1, quantity: 1 }], 'cod'), /Cash on Delivery is available only up to/);
  assert.ok((await priceCart([{ productId: ID1, quantity: 1 }], 'razorpay')).totalAmount === 6000);
});

test('provider deadline fails closed without hanging a worker',async()=>{
 const {withProviderDeadline}=require('../lib/razorpay');
 assert.equal(await withProviderDeadline(()=>Promise.resolve('fixture'),100), 'fixture');
 await assert.rejects(withProviderDeadline(()=>new Promise(()=>{}),10),/deadline exceeded/);
});

test('isolated shopper endpoints cannot be used on a real-store deployment', async () => {
  for (const endpoint of ['/api/auth/shopper/register','/api/auth/shopper/login','/api/auth/shopper/recover','/api/auth/shopper/recovery-code','/api/auth/shopper/google/start']) {
    assert.equal((await request(app).post(endpoint).send({password:'SyntheticFixture123!'})).status,404);
  }
});
