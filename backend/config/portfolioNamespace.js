const { assertPortfolioDatabase } = require('./portfolioDatabase');
const markerCollection = 'portfolio_namespace';
const markerId = 'fashion-portfolio-namespace-v1';

class PortfolioNamespaceError extends Error {
  constructor() {
    super('Portfolio database is not an empty unclassified namespace or a recognized initialized demo. Choose a new empty versioned database.');
    this.name = 'PortfolioNamespaceError';
  }
}

function expectedMarker(config) {
  return { _id: markerId, namespace: config.portfolioDb, kind: 'fictional-fashion-portfolio', version: 1 };
}

function checkDatabase(db, config) {
  assertPortfolioDatabase(config);
  if (!config.portfolioDemo || db.databaseName !== config.portfolioDb) {
    throw new PortfolioNamespaceError();
  }
}

async function hasRecognizedMarker(db, config) {
  checkDatabase(db, config);
  const expected = expectedMarker(config);
  // Only look up our exact metadata document. Never fetch users, products,
  // or data from another collection when classifying an existing namespace.
  const marker = await db.collection(markerCollection).findOne(
    { _id: markerId }, { projection: { namespace: 1, kind: 1, version: 1 } }
  );
  if (!marker) return false;
  if (marker.namespace !== expected.namespace || marker.kind !== expected.kind || marker.version !== expected.version) {
    throw new PortfolioNamespaceError();
  }
  return true;
}

async function initializePortfolioNamespace(db, config, markStage = () => {}) {
  markStage('namespace-marker-read');
  if (await hasRecognizedMarker(db, config)) return;
  // A first release MUST be an empty namespace: no pre-created collections.
  // Inspect metadata only; even empty unclassified collections are refused.
  markStage('namespace-collection-list');
  const collections = await db.listCollections({}, { nameOnly: true }).toArray();
  if (collections.length) {
    // A concurrent, legitimate first startup may just have inserted the marker.
    markStage('namespace-marker-reread');
    if (await hasRecognizedMarker(db, config)) return;
    throw new PortfolioNamespaceError();
  }
  markStage('namespace-marker-write');
  try {
    await db.collection(markerCollection).insertOne(expectedMarker(config));
  } catch (error) {
    // Two legitimate instances racing first startup converge on one marker.
    if (error.code !== 11000) throw error;
    markStage('namespace-marker-reread');
    if (!(await hasRecognizedMarker(db, config))) throw error;
  }
}

async function assertInitializedPortfolioNamespace(db, config) {
  if (!(await hasRecognizedMarker(db, config))) throw new PortfolioNamespaceError();
}

module.exports = { initializePortfolioNamespace, assertInitializedPortfolioNamespace, PortfolioNamespaceError };
