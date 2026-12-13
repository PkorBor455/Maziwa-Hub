const express = require('express');
const { requireLogin } = require('../middleware/auth');
const { createFarmer, listFarmerDeliveries } = require('../controllers/farmerController');

const router = express.Router();

router.post('/', requireLogin, createFarmer);
router.get('/:farmerNo/deliveries', requireLogin, listFarmerDeliveries);

module.exports = router;
