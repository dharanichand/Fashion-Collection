// Usage:  ADMIN_EMAIL=you@gmail.com ADMIN_PASSWORD='StrongPass123' ADMIN_NAME='Owner' npm run create-admin
//   or:   npm run create-admin -- you@gmail.com 'StrongPass123' 'Owner Name'
// If the email already exists (e.g. signed up with Google), that account is promoted to admin.
const mongoose = require('mongoose');
const { config, validate } = require('../config/env');
const User = require('../models/User');

(async () => {
  validate();
  if (config.portfolioDemo) throw new Error("This command is for a private/local store only, not the public portfolio.");
  const [, , a1, a2, a3] = process.argv;
  const email = (a1 || process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = a2 || process.env.ADMIN_PASSWORD;
  const name = a3 || process.env.ADMIN_NAME || 'Store Owner';
  if (!email) { console.error('Provide an email (ADMIN_EMAIL or first argument).'); process.exit(1); }

  await mongoose.connect(config.mongoUri);
  let user = await User.findOne({ email }).select('+password');
  if (user) {
    user.role = 'admin';
    if (password) { if (password.length < 8) throw new Error('Password must be 8+ characters'); user.password = password; user.authProvider = 'local'; }
    await user.save({ validateBeforeSave: false });
    console.log(`✅ ${email} is now an admin.`);
  } else {
    if (!password || password.length < 8) throw new Error('Provide a password of 8+ characters (ADMIN_PASSWORD or second argument).');
    await User.create({ name, email, password, role: 'admin', authProvider: 'local' });
    console.log(`✅ Admin created: ${email}`);
  }
  process.exit(0);
})().catch((e) => { console.error('❌', e.message); process.exit(1); });
