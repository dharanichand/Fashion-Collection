const mongoose = require('mongoose');
const { config } = require('./env');
const { assertPortfolioDatabase } = require('./portfolioDatabase');
const { initializePortfolioNamespace } = require('./portfolioNamespace');

const connectDB = async () => {
  try {
    assertPortfolioDatabase(config);
    // Use a raw connection first; Mongoose's automatic model collection/index
    // creation must not run against an existing unclassified namespace.
    if (config.portfolioDemo) {
      const preflight = new mongoose.mongo.MongoClient(config.mongoUri, { serverSelectionTimeoutMS: 10000 });
      try {
        await preflight.connect();
        await initializePortfolioNamespace(preflight.db(config.portfolioDb), config);
      } finally {
        await preflight.close();
      }
    }
    mongoose.set('strictQuery', true);
    const conn = await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000, ...(config.portfolioDemo ? { dbName: config.portfolioDb } : {}) });
    if (config.portfolioDemo && conn.connection.name !== config.portfolioDb) {
      await mongoose.disconnect();
      throw new Error('Portfolio connection refused an unexpected database.');
    }
    console.log(`MongoDB connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error('MongoDB connection error:', config.isProd ? (error.name + (error.code ? ' '+error.code : '')) : error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
