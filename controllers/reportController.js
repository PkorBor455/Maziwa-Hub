const pool = require('../config/db');

// GET /api/reports/farmer-totals?month=2026-10
// Report 1: each farmer's total litres and total amount for the month.
async function farmerTotals(req, res, next) {
  const month = req.query.month || '2026-10';

  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return res.status(400).json({ error: 'month must look like 2026-10' });
  }

  const from = `${month}-01`;
  // Last day of the month, so the answer is correct for February too.
  const [year, monthNumber] = month.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const to = `${month}-${String(lastDay).padStart(2, '0')}`;

  try {
    const [rows] = await pool.query(
      `SELECT d.farmer_no,
              f.full_name,
              SUM(d.litres) AS total_litres,
              SUM(d.amount) AS total_amount
         FROM deliveries d
         JOIN farmers f ON f.farmer_no = d.farmer_no
        WHERE d.delivery_date >= ?
          AND d.delivery_date <  DATE_ADD(?, INTERVAL 1 MONTH)
        GROUP BY d.farmer_no, f.full_name
        ORDER BY total_amount DESC`,
      [from, from]
    );

    res.status(200).json({
      month,
      from,
      to,
      farmers: rows,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { farmerTotals };
