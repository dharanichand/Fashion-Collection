const mongoose = require('mongoose');
const { config } = require('./env');
const { assertPortfolioDatabase } = require('./portfolioDatabase');
const { initializePortfolioNamespace } = require('./portfolioNamespace');

// Provider error messages may contain a URI, host, username or database name.
// Only fixed labels and numeric error codes are safe production diagnostics.
const safeErrorNames = new Set(['Error', 'MongoError', 'MongoServerError', 'MongoParseError',
  'MongoInvalidArgumentError', 'MongoNetworkError', 'MongoNetworkTimeoutError',
  'MongoServerSelectionError', 'MongooseServerSelectionError', 'MongoCompatibilityError',
  'MongoTopologyClosedError', 'PortfolioNamespaceError']);

function redactedDiagnostic(error) {
  const name = safeErrorNames.has(error?.name) ? error.name : 'Error';
  const code = Number.isSafeInteger(error?.code) ? ' ' + error.code : '';
  // Match only known provider wording and log a fixed category, never the
  // message itself. Atlas can report authentication failure under code 8000.
  const message = typeof error?.message === 'string' ? error.message : '';
  const category = /bad auth|authentication failed/i.test(message) ? ' category=authentication' :
    /not authorized|unauthorized|requires authentication/i.test(message) ? ' category=authorization' : '';
  return name + code + category;
}

const connectDB = async () => {
  let stage = 'configuration';
  try {
    assertPortfolioDatabase(config);
    // Use a raw connection first; Mongoose's automatic model collection/index
    // creation must not run against an existing unclassified namespace.
    if (config.portfolioDemo) {
      stage = 'raw-client-construct';
      const preflight = new mongoose.mongo.MongoClient(config.mongoUri, { serverSelectionTimeoutMS: 10000 });
      try {
        stage = 'raw-client-connect';
        await preflight.connect();
        await initializePortfolioNamespace(preflight.db(config.portfolioDb), config, nextStage => { stage = nextStage; });
      } catch (error) {
        // Cleanup must not mask the original failing phase (or its code).
        try { await preflight.close(); } catch {}
        throw error;
      }
      stage = 'raw-client-close';
      await preflight.close();
    }
    stage = 'mongoose-connect';
    mongoose.set('strictQuery', true);
    const conn = await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000, ...(config.portfolioDemo ? { dbName: config.portfolioDb } : {}) });
    stage = 'mongoose-namespace-check';
    if (config.portfolioDemo && conn.connection.name !== config.portfolioDb) {
      await mongoose.disconnect();
      throw new Error('Portfolio connection refused an unexpected database.');
    }
    console.log(`MongoDB connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error('MongoDB connection error: stage=' + stage, config.isProd ? redactedDiagnostic(error) : error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
