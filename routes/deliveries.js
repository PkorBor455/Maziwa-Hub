const express = require('express');
const { requireLogin, requireRole } = require('../middleware/auth');
const {
  listDeliveries,
  createDelivery,
  updateDelivery,
  deleteDelivery,
} = require('../controllers/deliveryController');

const router = express.Router();

// A farmer must not record, change or remove deliveries. Only clerks and managers may.
const clerkOrManager = [requireLogin, requireRole('clerk', 'manager')];

router.get('/', ...clerkOrManager, listDeliveries);
router.post('/', ...clerkOrManager, createDelivery);
router.patch('/:id', ...clerkOrManager, updateDelivery);
router.delete('/:id', ...clerkOrManager, deleteDelivery);

module.exports = router;
