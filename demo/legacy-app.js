// The previous student's app.js, kept only to show the old behaviour.
// Run it with:  node demo/legacy-app.js     (listens on port 3001)
const express = require('express');
const jwt = require('jsonwebtoken');

const app = express();
const deliveries = [];

// The paper says requireLogin blocks any request that has no valid token.
// The original file never defined it, so this copy adds the version the
// previous student described: it checks a token signed with the secret
// that the old login route used ('12345').
function requireLogin(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  try {
    jwt.verify(token, '12345');
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'No valid token' });
  }
}

app.get('/api/deliveries', (req, res) => {
  res.json(deliveries);
});

app.use(express.json());
app.use(requireLogin);

app.post('/api/deliveries', (req, res) => {
  const { farmerId, litres } = req.body;
  if (litres > 0) {
    deliveries.push({ farmerId, litres });
    res.send('Saved');
  }
});

app.listen(3001);
