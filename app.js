const express = require('express');

// Builds the Express application. server.js starts it, tests import it.
function createApp() {
  const app = express();

  app.use(express.json());

  app.get('/', (req, res) => {
    res.json({ name: 'MaziwaHub API', cooperative: 'Elgon Valley Dairy Cooperative' });
  });

  return app;
}

module.exports = { createApp };
