const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const request = require('supertest');
const Product = require('../models/Product');
const router = require('../routes/products');
const { buildBrowseWindows, buildFindQuery, catalogueOptions, encodeCursor, parseCursor } = require('../lib/catalogue');

const app = express();
app.use('/api/products', router);
app.use((error, _req, res, _next) => res.status(error.status || 500).json({ success: false, message: error.message }));

const row = (n, fields = {}) => ({
  _id: n.toString(16).padStart(24, '0'),
  createdAt: new Date('2026-01-01T00:00:00Z'),
  name: `Test product ${n}`,
  price: 100,
  images: [{ url: 'https://example.test/product.jpg' }],
  ...fields,
});

function mockModel(t, results, total) {
  const calls = [];
  t.mock.method(Product, 'find', (query) => {
    const call = { query, methods: {} };
    calls.push(call);
    const index = calls.length - 1;
    const chain = {};
    for (const method of ['select', 'slice', 'sort', 'limit', 'maxTimeMS', 'skip', 'hint']) {
      chain[method] = (...args) => { call.methods[method] = args; return chain; };
    }
    chain.lean = async () => results[index] || [];
    return chain;
  });
  const count = t.mock.method(Product, 'countDocuments', () => ({maxTimeMS:async()=>{
    assert.notEqual(total, undefined, 'cursor mode must not count documents');
    return total;
  }}));
  return { calls, count };
}

test('cursor API uses a bounded lookahead, omits total and resumes after the last visible item', async (t) => {
  const { calls, count } = mockModel(t, [[row(3), row(2), row(1)], [row(1)]]);
  const first = await request(app).get('/api/products?pagination=cursor&limit=2&category=rings');
  assert.equal(first.status, 200, first.text);
  assert.deepEqual(first.body.products.map(p => p._id), [row(3)._id, row(2)._id]);
  assert.equal(first.body.products[0].createdAt, undefined);
  assert.deepEqual(Object.keys(first.body.pagination).sort(), ['hasMore', 'limit', 'mode', 'nextCursor']);
  assert.equal(first.body.pagination.mode, 'cursor');
  assert.equal(first.body.pagination.hasMore, true);
  assert.deepEqual(calls[0].query, { isActive: { $in: [true, null] }, category: 'rings' });
  assert.deepEqual(calls[0].methods.sort, [{ createdAt: -1, _id: -1 }]);
  assert.deepEqual(calls[0].methods.limit, [3]);
  assert.deepEqual(calls[0].methods.slice, ['images', 2]);
  assert.deepEqual(calls[0].methods.maxTimeMS, [4000]);
  assert.equal(calls[0].methods.skip, undefined);

  const next = await request(app).get('/api/products').query({
    pagination: 'cursor', limit: 2, category: 'rings', cursor: first.body.pagination.nextCursor,
  });
  assert.equal(next.status, 200, next.text);
  assert.deepEqual(next.body.products.map(p => p._id), [row(1)._id]);
  assert.deepEqual(next.body.pagination, { mode: 'cursor', limit: 2, hasMore: false, nextCursor: null });
  assert.equal(calls[1].query._id.$lt.toString(), row(2)._id);
  assert.equal(calls[1].query.createdAt.toISOString(), row(2).createdAt.toISOString());
  assert.equal(calls[2].query.createdAt.$lt.toISOString(), row(2).createdAt.toISOString());
  assert.deepEqual(calls[2].methods.limit, [2]);
  assert.equal(count.mock.callCount(), 0);
});

test('cursor URLs are rejected if malformed or if filters or sort changed', async (t) => {
  const { calls } = mockModel(t, []);
  const filtered = catalogueOptions({ category: 'rings', minPrice: '0', sort: 'price-low' });
  const good = encodeCursor(row(2), 'browse', filtered);
  const path = '/api/products';
  for (const query of [
    { cursor: 'not+a+cursor' },
    { cursor: '' },
    { cursor: good, category: 'bracelets', minPrice: '0', sort: 'price-low' },
    { cursor: good, category: 'rings', minPrice: '0', sort: 'price-high' },
    { minPrice: '500', maxPrice: '400' },
    { minPrice: 'Infinity' },
  ]) {
    const res = await request(app).get(path).query({ pagination: 'cursor', ...query });
    assert.equal(res.status, 400, res.text);
  }
  assert.equal(calls.length, 0);
});

test('legacy numbered route retains skip, count and pagination keys', async (t) => {
  const { calls, count } = mockModel(t, [[row(2)]], 50);
  const result = await request(app).get('/api/products?page=2&limit=12');
  assert.equal(result.status, 200, result.text);
  assert.deepEqual(result.body.pagination, { total: 50, page: 2, pages: 5, limit: 12 });
  assert.deepEqual(calls[0].methods.skip, [12]);
  assert.equal(count.mock.callCount(), 1);
});

test('exact SKU lookup takes precedence and uses the SKU index', async (t) => {
  const { calls } = mockModel(t, [[row(2), row(1)], [row(1)]]);
  const first = await request(app).get('/api/products?pagination=cursor&search=rg-12&limit=1');
  assert.equal(first.status, 200, first.text);
  assert.equal(calls[0].query.sku, 'RG-12');
  assert.deepEqual(calls[0].methods.hint, ['sku_1']);
  const next = await request(app).get('/api/products').query({
    pagination: 'cursor', limit: 1, search: 'rg-12', cursor: first.body.pagination.nextCursor,
  });
  assert.equal(next.status, 200, next.text);
  assert.equal(calls[1].query.sku, 'RG-12');
  assert.equal(calls[1].query.$text, undefined);
  assert.equal(calls[1].query.$or[1]._id.$lt.toString(), row(2)._id);
});

test('indexed text lookup follows an SKU miss and continuation does not repeat that probe', async (t) => {
  const { calls } = mockModel(t, [[], [row(2), row(1)], [row(1)]]);
  const first = await request(app).get('/api/products?pagination=cursor&search=kundan&limit=1');
  assert.equal(first.status, 200, first.text);
  assert.equal(calls[0].query.sku, 'KUNDAN');
  assert.deepEqual(calls[1].query.$text, { $search: 'kundan' });
  const next = await request(app).get('/api/products').query({
    pagination: 'cursor', limit: 1, search: 'kundan', cursor: first.body.pagination.nextCursor,
  });
  assert.equal(next.status, 200, next.text);
  assert.deepEqual(calls[2].query.$text, { $search: 'kundan' });
  assert.equal(calls[2].query.sku, undefined);
  assert.equal(calls[2].query.$or[1]._id.$lt.toString(), row(2)._id);
});

test('price and rating tuple filters preserve direction and historical unrated items', () => {
  const low = catalogueOptions({ sort: 'price-low', minPrice: '0', maxPrice: '120' });
  const lowToken = parseCursor(encodeCursor(row(2), 'browse', low), low);
  const lowQuery = buildFindQuery(low, 'browse', lowToken);
  assert.deepEqual(lowQuery.price, { $gte: 0, $lte: 120 });
  assert.deepEqual(lowQuery.$or[0], { price: { $gt: 100 } });
  assert.equal(lowQuery.$or[1]._id.$gt.toString(), row(2)._id);

  const high = catalogueOptions({ sort: 'price-high' });
  const highToken = parseCursor(encodeCursor(row(3), 'browse', high), high);
  assert.deepEqual(buildFindQuery(high, 'browse', highToken).$or[0], { price: { $lt: 100 } });

  const rating = catalogueOptions({ sort: 'rating' });
  const rated = row(3, { ratings: { average: 5 } });
  const ratedToken = parseCursor(encodeCursor(rated, 'browse', rating), rating);
  assert.deepEqual(buildFindQuery(rating, 'browse', ratedToken).$or[2], { 'ratings.average': null });
  const unratedToken = parseCursor(encodeCursor(row(2), 'browse', rating), rating);
  const unrated = buildFindQuery(rating, 'browse', unratedToken);
  assert.equal(unrated['ratings.average'], null);
  assert.equal(unrated._id.$lt.toString(), row(2)._id);
});


test('browse windows enclose distinct ranges and preserve the price bounds', () => {
  const options = catalogueOptions({ sort: 'price-low', minPrice: '75', maxPrice: '120' });
  const cursor = parseCursor(encodeCursor(row(2), 'browse', options), options);
  const [ties, after] = buildBrowseWindows(options, cursor);
  assert.equal(ties.price, 100);
  assert.equal(ties._id.$gt.toString(), row(2)._id);
  assert.deepEqual(after.price, { $gte: 75, $lte: 120, $gt: 100 });
  assert.equal(after._id, undefined);
  const outside = parseCursor(encodeCursor(row(2, { price: 70 }), 'browse', options), options);
  assert.deepEqual(buildBrowseWindows(options, outside).map(q => q.price), [{ $gte: 75, $lte: 120, $gt: 70 }]);
  const rating = catalogueOptions({ sort: 'rating' });
  const rated = parseCursor(encodeCursor(row(3, { ratings: { average: 4 } }), 'browse', rating), rating);
  assert.deepEqual(buildBrowseWindows(rating, rated).map(q => q['ratings.average']), [4, { $lt: 4 }, null]);
  const unrated = parseCursor(encodeCursor(row(2), 'browse', rating), rating);
  assert.deepEqual(buildBrowseWindows(rating, unrated).map(q => q['ratings.average']), [null]);
});

test('filled tie windows skip later database reads', async t => {
  const options = catalogueOptions({ limit: '2' });
  const cursor = encodeCursor(row(4), 'browse', options);
  const { calls } = mockModel(t, [[row(3), row(2), row(1)]]);
  const res = await request(app).get('/api/products').query({ pagination: 'cursor', limit: 2, cursor });
  assert.equal(res.status, 200, res.text);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].methods.limit, [3]);
  assert.equal(res.body.pagination.hasMore, true);
});
