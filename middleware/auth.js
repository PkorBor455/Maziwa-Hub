require('dotenv').config();
const jwt = require('jsonwebtoken');

// Blocks a request that has no valid token.
// A valid token is a JSON Web Token signed with JWT_SECRET and sent as
// "Authorization: Bearer <token>".
function requireLogin(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'You must log in first. Send a Bearer token.' });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Your token is invalid or has expired.' });
  }
}

module.exports = { requireLogin };
