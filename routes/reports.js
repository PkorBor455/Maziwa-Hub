const express = require('express');
const { requireLogin } = require('../middleware/auth');
const { farmerTotals } = require('../controllers/reportController');

const router = express.Router();

router.get('/farmer-totals', requireLogin, farmerTotals);

module.exports = router;
