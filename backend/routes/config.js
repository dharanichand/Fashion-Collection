const express = require('express');
const { config } = require('../config/env');
const categories = require('../config/categories');

const router = express.Router();

// Public, non-secret settings the website needs. Edit them in backend/.env — no code changes.
router.get('/', (req, res) => {
  res.json({
    success: true,
    portfolioDemo: config.portfolioDemo,
    store: config.store,
    shipping: config.shipping,
    cod: { enabled: config.cod.enabled, fee: config.cod.fee, maxAmount: config.cod.maxAmount },
    razorpayEnabled: config.razorpayEnabled,
    googleClientId: config.googleClientId || null,
    shopperGoogleEnabled: Boolean(config.portfolioGoogle),
    accountMailEnabled: config.accountMailEnabled,
    uploadEnabled: config.cloudinaryEnabled,
    categories: config.portfolioDemo ? categories.filter(({value}) => require('../data/sampleProducts').some(p => p.category === value)) : categories,
  });
});

module.exports = router;
