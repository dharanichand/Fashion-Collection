// Public portfolio databases are intentionally versioned so a new release can
// use an empty namespace without reusing the legacy demo or private store.
const prefix = 'fashion_collections_portfolio_';
// Atlas Free clusters allow database names of at most 38 bytes.
const maxAtlasFreeDatabaseNameBytes = 38;
const versionedName = /^fashion_collections_portfolio_[0-9]{4}_[a-z0-9]+(?:_[a-z0-9]+)*$/;

function uriDatabaseName(uri) {
  // MongoDB connection strings can have multiple hosts (unlike WHATWG URLs).
  // Extract only the database path; never log or return the credential.
  const path = /^mongodb(?:\+srv)?:\/\/[^/]+\/([^/?#]+)(?:\?[^#]*)?$/.exec(uri || '')?.[1];
  if (!path) return undefined;
  try { return decodeURIComponent(path); } catch { return undefined; }
}

function portfolioDatabaseProblems({ portfolioDemo, portfolioDb, mongoUri }) {
  const problems = [];
  const uriDb = uriDatabaseName(mongoUri);
  if (portfolioDemo) {
    if (typeof portfolioDb !== 'string' || Buffer.byteLength(portfolioDb, 'utf8') > maxAtlasFreeDatabaseNameBytes || portfolioDb !== portfolioDb.trim() || !versionedName.test(portfolioDb)) {
      problems.push('PORTFOLIO_DB_NAME must be an explicit versioned fashion_collections_portfolio_<year>_<release> name (38 bytes maximum for Atlas Free)');
    }
    if (!uriDb || uriDb !== portfolioDb) {
      problems.push('MONGODB_URI must explicitly name the same PORTFOLIO_DB_NAME database');
    }
  } else if (portfolioDb !== undefined || uriDb?.startsWith(prefix)) {
    problems.push('Portfolio database configuration is forbidden when PORTFOLIO_DEMO is not true');
  }
  return problems;
}

function assertPortfolioDatabase(config) {
  const problems = portfolioDatabaseProblems(config);
  if (problems.length) throw new Error(problems.join('; '));
}

module.exports = { portfolioDatabaseProblems, assertPortfolioDatabase, uriDatabaseName };
