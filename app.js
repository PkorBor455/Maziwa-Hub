const express = require('express');
const cors = require('cors');
const deliveryRoutes = require('./routes/deliveries');
const reportRoutes = require('./routes/reports');
const farmerRoutes = require('./routes/farmers');
const authRoutes = require('./routes/auth');
const paymentRoutes = require('./routes/payments');
const payoutRoutes = require('./routes/payouts');
const centreRoutes = require('./routes/centres');
const { notFound, errorHandler } = require('./middleware/errorHandler');

// Builds the Express application. server.js starts it, tests import it.
function createApp() {
  const app = express();

  // Without this, a page on another port (file://, Live Server, 5500) cannot read
  // the answers, because the browser blocks cross-origin responses that have no
  // Access-Control-Allow-Origin header. The API sends no cookies, only a Bearer
  // token, so any origin may call it.
  app.use(cors());

  // express.json() must come before the routes, otherwise req.body is undefined.
  app.use(express.json());

  // The farmer portal is plain HTML and JavaScript.
  app.use(express.static('public'));

  // Used by the hosting service to check that the server is alive.
  app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.get('/', (req, res) => {
    res.json({ name: 'MaziwaHub API', cooperative: 'Elgon Valley Dairy Cooperative' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/deliveries', deliveryRoutes);
  app.use('/api/farmers', farmerRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/payouts', payoutRoutes);
  app.use('/api/centres', centreRoutes);
  app.use('/api/reports', reportRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
