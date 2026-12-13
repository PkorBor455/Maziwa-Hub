const express = require('express');
const { requireLogin } = require('../middleware/auth');
const { listDeliveries, createDelivery } = require('../controllers/deliveryController');

const router = express.Router();

// requireLogin runs before both handlers, so no request reaches them without a token.
router.get('/', requireLogin, listDeliveries);
router.post('/', requireLogin, createDelivery);

module.exports = router;
