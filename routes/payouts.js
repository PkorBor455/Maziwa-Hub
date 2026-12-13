const express = require('express');
const { requireLogin, requireRole } = require('../middleware/auth');

const router = express.Router();

// POST /api/payouts/approve
// Only a manager may approve the monthly payout. The payout run itself
// (sending mobile money) is outside this CAT, so this route only records
// that the manager approved a month.
router.post('/approve', requireLogin, requireRole('manager'), (req, res) => {
  const month = (req.body && req.body.month) || '2026-10';

  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return res.status(400).json({ error: 'month must look like 2026-10' });
  }

  res.status(200).json({
    message: `Payout for ${month} approved`,
    month,
    approved_by_user_id: req.user.id,
  });
});

module.exports = router;
