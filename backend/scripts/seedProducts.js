// Usage:  npm run seed          -> adds demo products only if the shop has none
//         npm run seed:reset    -> DELETES ALL products and loads the demo set (asks you to type YES)
const readline = require('readline');
const mongoose = require('mongoose');
const { config, validate } = require('../config/env');
const Product = require('../models/Product');
const sample = require('../data/sampleProducts');

(async () => {
  validate();
  if (config.portfolioDemo || config.isProd) throw new Error('Sample seed/reset is prohibited in production. Use an isolated local development database.');
  await mongoose.connect(config.mongoUri);
  const reset = process.argv.includes('--reset');
  const count = await Product.countDocuments();

  if (reset && count > 0) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const answer = await new Promise((r) => rl.question(`This will DELETE ${count} existing products. Type YES to continue: `, r));
    rl.close();
    if (answer.trim() !== 'YES') { console.log('Cancelled.'); return process.exit(0); }
    await Product.deleteMany({});
  } else if (count > 0) {
    console.log(`Shop already has ${count} products — nothing to do. (Use npm run seed:reset to replace them.)`);
    return process.exit(0);
  }
  const added = await Product.insertMany(sample);
  console.log(`Added ${added.length} demo products.`);
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
