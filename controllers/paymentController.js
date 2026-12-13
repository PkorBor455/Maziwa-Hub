const pool = require('../config/db');

// GET /api/payments/:farmerNo
// What the cooperative owes one farmer, month by month.
async function farmerPayments(req, res, next) {
  const farmerNo = String(req.params.farmerNo).toUpperCase();

  try {
    const [farmers] = await pool.query(
      'SELECT farmer_no, full_name, phone FROM farmers WHERE farmer_no = ?',
      [farmerNo]
    );

    if (farmers.length === 0) {
      return res.status(404).json({ error: `Farmer ${farmerNo} does not exist` });
    }

    const [payments] = await pool.query(
      `SELECT DATE_FORMAT(d.delivery_date, '%Y-%m') AS month,
              COUNT(*)          AS deliveries,
              SUM(d.litres)     AS total_litres,
              SUM(d.amount)     AS total_amount
         FROM deliveries d
        WHERE d.farmer_no = ?
        GROUP BY DATE_FORMAT(d.delivery_date, '%Y-%m')
        ORDER BY month DESC`,
      [farmerNo]
    );

    res.status(200).json({
      farmer_no: farmers[0].farmer_no,
      full_name: farmers[0].full_name,
      payments,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { farmerPayments };
