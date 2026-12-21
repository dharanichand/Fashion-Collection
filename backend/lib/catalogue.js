// Keyset pagination for the public storefront; the legacy numbered API lives in the route.
const { Types } = require('mongoose');
const categories = require('../config/categories');

const SORTS = Object.freeze({
  newest: { field: 'createdAt', direction: -1 },
  'price-low': { field: 'price', direction: 1 },
  'price-high': { field: 'price', direction: -1 },
  rating: { field: 'ratings.average', direction: -1 },
});
const CATEGORY_KEYS = new Set(categories.map(({ value }) => value));
const LIST_FIELDS = 'name price originalPrice category images stock featured newArrival bestseller material ratings sku';
const TIME_LIMIT_MS = 4000;

function badRequest(message) {
  return Object.assign(new Error(message), { status: 400 });
}

function getSortName(raw) {
  return typeof raw === 'string' && Object.hasOwn(SORTS, raw) ? raw : 'newest';
}

function priceBound(query, key) {
  const input = query[key];
  if (input === undefined || input === '') return null;
  if (typeof input !== 'string' || input.trim() === '') throw badRequest('Price filters must be non-negative numbers.');
  const value = Number(input);
  if (!Number.isFinite(value) || value < 0) throw badRequest('Price filters must be non-negative numbers.');
  return value;
}

function catalogueOptions(params) {
  const { category = '', search: rawSearch, sort, featured, newArrival, bestseller, inStock, limit } = params;
  if (category !== '' && !CATEGORY_KEYS.has(category)) throw badRequest('Unknown product category.');
  if (rawSearch !== undefined && typeof rawSearch !== 'string') throw badRequest('Search must be text.');
  const minPrice = priceBound(params, 'minPrice');
  const maxPrice = priceBound(params, 'maxPrice');
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) throw badRequest('Minimum price cannot exceed maximum price.');

  const search = (rawSearch || '').trim().slice(0, 60);
  const sortName = getSortName(sort);
  const flags = [featured, newArrival, bestseller, inStock].map(value => value === 'true');
  // Treat unmarked older documents as visible, as in the numbered API. The
  // two-value $in can be merged in sort order by the compound browse indexes.
  const query = { isActive: { $in: [true, null] } };
  if (category) query.category = category;
  ['featured', 'newArrival', 'bestseller', 'stock'].forEach((field, i) => {
    if (flags[i]) query[field] = i === 3 ? { $gt: 0 } : true;
  });
  if (minPrice !== null || maxPrice !== null) {
    query.price = {};
    if (minPrice !== null) query.price.$gte = minPrice;
    if (maxPrice !== null) query.price.$lte = maxPrice;
  }

  return {
    query,
    search,
    sort: SORTS[sortName],
    limit: Math.min(48, Math.max(1, typeof limit === 'string' ? parseInt(limit, 10) || 24 : 24)),
    // The cursor is a public continuation pointer, not an authorization token.
    scope: JSON.stringify([category, search, sortName, minPrice, maxPrice, ...flags]),
  };
}

function parseCursor(raw, options) {
  if (raw === undefined) return null;
  if (typeof raw !== 'string' || raw.length > 1000 || !/^[A-Za-z0-9_-]+$/.test(raw)) {
    throw badRequest('Invalid catalogue cursor.');
  }
  const invalid = () => badRequest('Invalid catalogue cursor. Restart from the first page.');
  let token;
  try {
    token = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
  } catch {
    throw invalid();
  }

  if (!Array.isArray(token) || token.length !== 5) throw invalid();
  const [version, scope, searchMode, sortValue, id] = token;
  if (version !== 1 || scope !== options.scope || typeof id !== 'string' || !/^[a-f\d]{24}$/i.test(id)) throw invalid();
  if (!(options.search ? ['text', 'sku'] : ['browse']).includes(searchMode)) throw invalid();

  const { field } = options.sort;
  let value = sortValue;
  if (field === 'createdAt') {
    if (typeof sortValue !== 'string') throw invalid();
    value = new Date(sortValue);
    if (Number.isNaN(value.getTime()) || value.toISOString() !== sortValue) throw invalid();
  } else if (!(sortValue === null && field === 'ratings.average') &&
    (typeof sortValue !== 'number' || !Number.isFinite(sortValue) || sortValue < 0)) {
    throw invalid();
  }
  return { value, id: new Types.ObjectId(id), searchMode };
}

function encodeCursor(doc, searchMode, options) {
  const { field } = options.sort;
  const value = field === 'ratings.average' ? doc.ratings?.average ?? null : doc[field];
  return Buffer.from(JSON.stringify([1, options.scope, searchMode, value, String(doc._id)])).toString('base64url');
}

function continuationFilter({ direction, field }, cursor) {
  const op = direction === 1 ? '$gt' : '$lt';
  const sameValue = { [field]: cursor.value, _id: { [op]: cursor.id } };
  if (cursor.value === null) return sameValue;

  const alternatives = [{ [field]: { [op]: cursor.value } }, sameValue];
  // Descending numeric sort puts missing ratings after numbers. Typed range
  // comparisons exclude null, so explicitly keep historical unrated entries.
  if (field === 'ratings.average') alternatives.push({ [field]: null });
  return { $or: alternatives };
}

function buildFindQuery(options, mode, cursor) {
  const searchFilter = mode === 'text'
    ? { $text: { $search: options.search } }
    : mode === 'sku' ? { sku: options.search.toUpperCase() } : {};
  const base = { ...options.query, ...searchFilter };
  return cursor ? { ...base, ...continuationFilter(options.sort, cursor) } : base;
}

// MongoDB can choose an ordered scan over the whole eligible catalogue for
// a lexicographic $or. Separate that boundary into adjacent index ranges:
// same field value after the cursor ID, then the remaining field values.
function buildBrowseWindows(options, cursor) {
  if (!cursor) return [options.query];
  const { direction, field } = options.sort;
  const { value, id } = cursor;
  const base = options.query;
  const op = direction === 1 ? '$gt' : '$lt';
  const bounds = base[field];
  const windows = [];
  if (!bounds || ((bounds.$gte === undefined || value >= bounds.$gte) &&
      (bounds.$lte === undefined || value <= bounds.$lte))) {
    windows.push({ ...base, [field]: value, _id: { [op]: id } });
  }
  if (value !== null) {
    windows.push({ ...base, [field]: { ...bounds, [op]: value } });
    // Mongo excludes null/missing values from numeric range predicates.
    // Those rows sort after numeric values for descending ratings.
    if (field === 'ratings.average') windows.push({ ...base, [field]: null });
  }
  return windows;
}

async function cursorPage(Product, params) {
  const options = catalogueOptions(params);
  const cursor = parseCursor(params.cursor, options);
  const { direction, field } = options.sort;
  const sort = { [field]: direction, _id: direction };
  const run = (mode, filter = buildFindQuery(options, mode, cursor), limit = options.limit + 1) => {
    const finder = Product.find(filter);
    // Exact SKU matches are sparse; prevent an index scan in display sort order.
    if (mode === 'sku') finder.hint({ sku: 1 });
    return finder.select(`${LIST_FIELDS} createdAt`)
      .slice('images', 2)
      .sort(sort)
      .limit(limit)
      .maxTimeMS(TIME_LIMIT_MS)
      .lean();
  };

  // For terms valid as an SKU, give exact code matches precedence. A small
  // equality probe is cheaper than a substring scan or a misleading text match.
  // A continuation stays on its original search path.
  let mode = cursor?.searchMode || (options.search ? (options.search.length <= 40 ? 'sku' : 'text') : 'browse');
  let rows;
  if (mode === 'browse' && cursor) {
    rows = [];
    for (const filter of buildBrowseWindows(options, cursor)) {
      const remaining = options.limit + 1 - rows.length;
      if (remaining === 0) break;
      rows.push(...await run(mode, filter, remaining));
    }
  } else {
    rows = await run(mode);
    if (!cursor && mode === 'sku' && rows.length === 0) {
      mode = 'text';
      rows = await run(mode);
    }
  }

  const hasMore = rows.length > options.limit;
  const page = rows.slice(0, options.limit);
  return {
    products: page.map(({ createdAt, ...doc }) => doc),
    pagination: {
      mode: 'cursor',
      limit: options.limit,
      hasMore,
      nextCursor: hasMore ? encodeCursor(page.at(-1), mode, options) : null,
    },
  };
}

module.exports = { LIST_FIELDS, SORTS, buildBrowseWindows, buildFindQuery, catalogueOptions, cursorPage, encodeCursor, getSortName, parseCursor };
