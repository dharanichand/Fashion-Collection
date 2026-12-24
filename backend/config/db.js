const mongoose = require('mongoose');
const { config } = require('./env');

const connectDB = async () => {
  try {
    mongoose.set('strictQuery', true);
    const conn = await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000, ...(config.portfolioDemo ? { dbName: config.portfolioDb } : {}) });
    console.log(`MongoDB connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error('MongoDB connection error:', config.isProd ? (error.name + (error.code ? ' '+error.code : '')) : error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
