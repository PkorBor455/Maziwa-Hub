const express = require('express');
const { requireLogin, requireRole, requireSelfOrRole } = require('../middleware/auth');
const { createFarmer, listFarmerDeliveries } = require('../controllers/farmerController');

const router = express.Router();

router.post('/', requireLogin, requireRole('clerk', 'manager'), createFarmer);

// A farmer may open only his or her own delivery list.
router.get('/:farmerNo/deliveries', requireLogin, requireSelfOrRole('clerk', 'manager'), listFarmerDeliveries);

module.exports = router;
