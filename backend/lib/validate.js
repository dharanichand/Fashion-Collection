const { z } = require('zod');

// Validates req.body against a zod schema and replaces it with the parsed (stripped) value.
// This also blocks NoSQL-injection payloads such as { "email": { "$gt": "" } }.
const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const first = result.error.issues[0];
    const field = first.path.join('.') || 'input';
    return res.status(400).json({ success: false, message: `${field}: ${first.message}` });
  }
  req.body = result.data;
  next();
};

const phone = z.string().trim().regex(/^(\+?91)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number');
const pincode = z.string().trim().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit pincode');

module.exports = { validate, z, phone, pincode };
