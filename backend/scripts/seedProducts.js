require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Product = require('../models/Product');
const sampleProducts = require('../data/sampleProducts');

const run = async () => {
  await connectDB();

  const reset = process.argv.includes('--reset');
  if (reset) {
    await Product.deleteMany({});
    console.log('Old products removed.');
  }

  const existing = await Product.countDocuments();
  if (existing > 0 && !reset) {
    console.log(`${existing} products already exist. Use npm run seed:reset to replace them.`);
  } else {
    const products = await Product.insertMany(sampleProducts);
    console.log(`${products.length} demo products inserted.`);
  }

  await mongoose.disconnect();
};

run().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  process.exit(1);
});
