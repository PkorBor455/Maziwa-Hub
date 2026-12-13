// Returns a token for testing the API by hand (for example in Postman).
// Usage: node scripts/make-token.js 1
require('dotenv').config();
const jwt = require('jsonwebtoken');

const id = Number(process.argv[2] || 1);
const role = process.argv[3] || 'clerk';
const secret = process.env.JWT_SECRET;

console.log(jwt.sign({ id, role }, secret, { expiresIn: process.env.JWT_EXPIRES_IN || '1h' }));
