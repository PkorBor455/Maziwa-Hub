const express = require('express');
const { requireLogin, requireSelfOrRole } = require('../middleware/auth');
const { farmerPayments } = require('../controllers/paymentController');

const router = express.Router();

// A farmer sees only his or her own payments. Clerks and managers see any farmer's.
router.get('/:farmerNo', requireLogin, requireSelfOrRole('clerk', 'manager'), farmerPayments);

module.exports = router;
