const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { config } = require('../config/env');

const protect = async (req, res, next) => {
  try {
    const header = req.headers.authorization || '';
    const bearer=header.startsWith('Bearer ') ? header.split(' ')[1] : null;
    const cookie=(req.headers.cookie||'').split(';').map(v=>v.trim()).find(v=>v.startsWith('fc_session='));
    const token=bearer || (cookie && decodeURIComponent(cookie.slice('fc_session='.length)));
    if (!bearer && cookie && !['GET','HEAD','OPTIONS'].includes(req.method)) {
      const origin=req.get('origin');
      if (!origin || (!config.clientUrls.includes(origin) && origin !== req.protocol+'://'+req.get('host'))) return res.status(403).json({success:false,message:'Invalid request origin'});
    }
    if (!token) return res.status(401).json({ success: false, message: 'Please log in to continue' });

    const decoded = jwt.verify(token, config.jwtSecret,{algorithms:['HS256']});
    const user = await User.findById(decoded.id).select('-password');
    if (!user || (decoded.v || 0)!==(user.tokenVersion || 0) || (config.portfolioDemo && (!user.demoExpiresAt || user.demoExpiresAt <= new Date()))) return res.status(401).json({ success: false, message: 'Account not found' });

    // The signed cookie (or explicit bearer) remains the sole authorizing identity.
    // A stale browser tab must never act as a different account sharing its cookie.
    if(!bearer && !(req.method==='GET'&&req.originalUrl.split('?')[0]==='/api/auth/profile') && req.get('X-FC-Account')!==String(user._id)){
      return res.status(409).json({success:false,code:'ACCOUNT_CHANGED',message:'Your account changed in another tab. Review the current account and try again.'});
    }
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Session expired, please log in again' });
  }
};

const adminOnly = (req, res, next) => {
  if (req.user && req.user.role === 'admin') return next();
  res.status(403).json({ success: false, message: 'Admin access required' });
};

module.exports = { protect, adminOnly };
