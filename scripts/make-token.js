// Returns a token for testing the API by hand (for example in Postman).
// Use this only as a shortcut; the real tokens come from POST /api/auth/login.
// Usage: node scripts/make-token.js 1 clerk
//        node scripts/make-token.js 2 farmer F012
require('dotenv').config({ quiet: true });
const jwt = require('jsonwebtoken');

const id = Number(process.argv[2] || 1);
const role = process.argv[3] || 'clerk';
const farmerNo = process.argv[4] || null;

console.log(
  jwt.sign({ sub: id, role, farmerNo }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  })
);
