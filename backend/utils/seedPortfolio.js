const { createHash } = require('node:crypto');
const mongoose = require('mongoose');
const Product = require('../models/Product');
const User = require('../models/User');
const Order = require('../models/Order');
const samples = require('../data/sampleProducts');
const { config } = require('../config/env');
const { assertPortfolioDatabase } = require('../config/portfolioDatabase');
const { assertInitializedPortfolioNamespace } = require('../config/portfolioNamespace');

module.exports = async function seedPortfolio() {
  assertPortfolioDatabase(config);
  if (!config.portfolioDemo || mongoose.connection.name !== config.portfolioDb) {
    throw new Error('Portfolio seed refused an unexpected database.');
  }
  await assertInitializedPortfolioNamespace(mongoose.connection.db, config);
  // Stable fixture IDs make the operation idempotent across restarts and deployment overlap.
  const documents = samples.map(sample => ({
    ...sample, _id: new mongoose.Types.ObjectId(createHash('sha256').update('fashion-portfolio-v1:' + sample.sku).digest('hex').slice(0, 24)),
    isActive: true, updatedAt: sample.createdAt,
  }));
  const existing = await Product.countDocuments({ _id: { $nin: documents.map(({ _id }) => _id) } });
  if (existing) throw new Error('Portfolio database contains non-fixture products; refusing to publish.');
  await Promise.all([Product.init(), User.init(), Order.init()]);
  await Product.bulkWrite(documents.map(({ _id, designSku, variantLabel, ...fixture }) => ({
    updateOne: { filter: { _id }, update: { $setOnInsert: fixture, ...(designSku ? {$set:{designSku,variantLabel}} : {}) }, upsert: true, timestamps: false },
  })), { ordered: false });
  console.log('Portfolio fixtures ready:', documents.length);
};
