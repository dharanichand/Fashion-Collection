const Product = require('../models/Product');
const sampleProducts = require('../data/sampleProducts');

const seedDemoProducts = async () => {
  const shouldSeed = process.env.SEED_DEMO_PRODUCTS !== 'false';
  if (!shouldSeed) return;

  const count = await Product.countDocuments();
  if (count > 0) {
    console.log(`🛍️ Products already available: ${count}`);
    return;
  }

  const products = await Product.insertMany(sampleProducts);
  console.log(`🛍️ Demo products added: ${products.length}`);
};

module.exports = seedDemoProducts;
