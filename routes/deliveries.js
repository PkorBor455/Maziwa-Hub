const express = require('express');
const { requireLogin } = require('../middleware/auth');
const {
  listDeliveries,
  createDelivery,
  updateDelivery,
  deleteDelivery,
} = require('../controllers/deliveryController');

const router = express.Router();

// requireLogin runs before the handlers, so no request reaches them without a token.
router.get('/', requireLogin, listDeliveries);
router.post('/', requireLogin, createDelivery);
router.patch('/:id', requireLogin, updateDelivery);
router.delete('/:id', requireLogin, deleteDelivery);

module.exports = router;
