const express = require('express');
const { requireLogin, requireRole } = require('../middleware/auth');
const { farmerTotals } = require('../controllers/reportController');

const router = express.Router();

// Totals for every farmer are for the office, not for a farmer's phone.
router.get('/farmer-totals', requireLogin, requireRole('clerk', 'manager'), farmerTotals);

module.exports = router;
