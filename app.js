const express = require('express');
const deliveryRoutes = require('./routes/deliveries');
const reportRoutes = require('./routes/reports');
const { notFound, errorHandler } = require('./middleware/errorHandler');

// Builds the Express application. server.js starts it, tests import it.
function createApp() {
  const app = express();

  // express.json() must come before the routes, otherwise req.body is undefined.
  app.use(express.json());

  app.get('/', (req, res) => {
    res.json({ name: 'MaziwaHub API', cooperative: 'Elgon Valley Dairy Cooperative' });
  });

  app.use('/api/deliveries', deliveryRoutes);
  app.use('/api/reports', reportRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
