const pool = require('../config/db');

// POST /api/farmers - add a new farmer
async function createFarmer(req, res, next) {
  const { farmerNo, fullName, phone, centreId } = req.body || {};

  if (!farmerNo || !fullName || !phone || !centreId) {
    return res.status(400).json({
      error: 'farmerNo, fullName, phone and centreId are required',
    });
  }
  if (!/^0\d{9}$/.test(String(phone))) {
    return res.status(400).json({ error: 'phone must be 10 digits starting with 0, e.g. 0700000111' });
  }

  try {
    const [centres] = await pool.query('SELECT centre_id FROM centres WHERE centre_id = ?', [centreId]);
    if (centres.length === 0) {
      return res.status(404).json({ error: `Centre ${centreId} does not exist` });
    }

    await pool.query(
      'INSERT INTO farmers (farmer_no, full_name, phone, centre_id) VALUES (?, ?, ?, ?)',
      [String(farmerNo).toUpperCase(), fullName, phone, centreId]
    );

    res.status(201).json({
      message: 'Farmer added',
      farmer: { farmer_no: String(farmerNo).toUpperCase(), full_name: fullName, phone, centre_id: Number(centreId) },
    });
  } catch (err) {
    // 1062 = duplicate key. Here it means the farmer number or the phone already exists.
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'That farmer number or phone number is already registered' });
    }
    next(err);
  }
}

// GET /api/farmers/:farmerNo/deliveries?page=1&limit=5
// One farmer's deliveries, a page at a time.
async function listFarmerDeliveries(req, res, next) {
  const farmerNo = String(req.params.farmerNo).toUpperCase();

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 5));
  const offset = (page - 1) * limit;

  try {
    const [farmers] = await pool.query(
      'SELECT farmer_no, full_name, phone, centre_id FROM farmers WHERE farmer_no = ?',
      [farmerNo]
    );

    if (farmers.length === 0) {
      return res.status(404).json({ error: `Farmer ${farmerNo} does not exist` });
    }

    const [[{ total }]] = await pool.query(
      'SELECT COUNT(*) AS total FROM deliveries WHERE farmer_no = ?',
      [farmerNo]
    );

    const [rows] = await pool.query(
      `SELECT d.delivery_no, d.delivery_date, c.centre_name, d.litres, d.rate, d.amount
         FROM deliveries d
         JOIN centres c ON c.centre_id = d.centre_id
        WHERE d.farmer_no = ?
        ORDER BY d.delivery_date, d.delivery_no
        LIMIT ? OFFSET ?`,
      [farmerNo, limit, offset]
    );

    res.status(200).json({
      farmer_no: farmers[0].farmer_no,
      full_name: farmers[0].full_name,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      deliveries: rows,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { createFarmer, listFarmerDeliveries };
