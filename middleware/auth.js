require('dotenv').config({ quiet: true });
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
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = {
      id: payload.sub ?? payload.id,
      role: payload.role,
      farmerNo: payload.farmerNo || null,
    };
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Your token is invalid or has expired.' });
  }
}

// Only these roles may continue. 403 means "I know who you are, but you may not do this".
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'You must log in first.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        error: `This action is only for: ${roles.join(', ')}. Your role is ${req.user.role || 'unknown'}.`,
      });
    }
    return next();
  };
}

// A farmer may only read his or her own records. Clerks and managers may read any.
function requireSelfOrRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'You must log in first.' });
    }
    const askedFor = String(req.params.farmerNo || '').toUpperCase();

    if (roles.includes(req.user.role)) {
      return next();
    }
    if (req.user.role === 'farmer' && req.user.farmerNo === askedFor) {
      return next();
    }
    return res.status(403).json({ error: 'You may only see your own records.' });
  };
}

module.exports = { requireLogin, requireRole, requireSelfOrRole };
