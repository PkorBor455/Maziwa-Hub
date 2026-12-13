const pool = require('../config/db');

// The old app used a number (12). The database uses 'F012'. Accept both.
function normaliseFarmerNo(value) {
  if (value === undefined || value === null || value === '') return null;
  const text = String(value).trim().toUpperCase();
  if (/^\d+$/.test(text)) return `F${text.padStart(3, '0')}`;
  return text;
}

// GET /api/deliveries - list all deliveries (login required)
async function listDeliveries(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT d.delivery_id, d.delivery_no, d.farmer_no, f.full_name,
              c.centre_name, d.delivery_date, d.litres, d.rate, d.amount
         FROM deliveries d
         JOIN farmers f ON f.farmer_no = d.farmer_no
         JOIN centres c ON c.centre_id = d.centre_id
        ORDER BY d.delivery_date, d.delivery_id`
    );
    res.status(200).json(rows);
  } catch (err) {
    next(err);
  }
}

// POST /api/deliveries - record one delivery
async function createDelivery(req, res, next) {
  const body = req.body || {};
  const litres = Number(body.litres);

  // 1. Validate litres before touching the database.
  if (body.litres === undefined || body.litres === null || body.litres === '') {
    return res.status(400).json({ error: 'litres is required and must be a number' });
  }
  if (Number.isNaN(litres) || litres <= 0) {
    return res.status(400).json({ error: 'litres must be greater than zero' });
  }

  // 2. The farmer must exist. 404 tells the clerk the farmer number is wrong.
  const farmerNo = normaliseFarmerNo(body.farmerNo !== undefined ? body.farmerNo : body.farmerId);
  if (!farmerNo) {
    return res.status(400).json({ error: 'farmerNo is required' });
  }

  try {
    const [farmers] = await pool.query(
      `SELECT f.farmer_no, f.centre_id, c.rate_per_litre
         FROM farmers f
         JOIN centres c ON c.centre_id = f.centre_id
        WHERE f.farmer_no = ?`,
      [farmerNo]
    );

    if (farmers.length === 0) {
      return res.status(404).json({ error: `Farmer ${farmerNo} does not exist` });
    }

    const farmer = farmers[0];
    const centreId = Number(body.centreId || farmer.centre_id);
    const rate = Number(body.rate || farmer.rate_per_litre);
    const deliveryDate = body.deliveryDate || new Date().toISOString().slice(0, 10);

    // 3. Build the delivery number inside a transaction so two clerks
    //    cannot get the same number.
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [[{ maxId }]] = await conn.query(
        'SELECT COALESCE(MAX(delivery_id), 0) AS maxId FROM deliveries FOR UPDATE'
      );
      const deliveryNo = `D${String(maxId + 1).padStart(3, '0')}`;

      const [result] = await conn.query(
        `INSERT INTO deliveries
           (delivery_no, farmer_no, centre_id, delivery_date, litres, rate)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [deliveryNo, farmer.farmer_no, centreId, deliveryDate, litres, rate]
      );

      await conn.commit();

      res.status(201).json({
        message: 'Delivery saved',
        delivery: {
          delivery_id: result.insertId,
          delivery_no: deliveryNo,
          farmer_no: farmer.farmer_no,
          centre_id: centreId,
          delivery_date: deliveryDate,
          litres,
          rate,
          amount: Number((litres * rate).toFixed(2)),
        },
      });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (err) {
    next(err);
  }
}

// PATCH /api/deliveries/:id - correct the litres on one delivery
async function updateDelivery(req, res, next) {
  const id = Number(req.params.id);
  const litres = Number(req.body && req.body.litres);

  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'delivery id must be a whole number' });
  }
  if (req.body.litres === undefined || req.body.litres === '' || Number.isNaN(litres) || litres <= 0) {
    return res.status(400).json({ error: 'litres must be a number greater than zero' });
  }

  try {
    const [result] = await pool.query(
      'UPDATE deliveries SET litres = ? WHERE delivery_id = ?',
      [litres, id]
    );

    // affectedRows is 0 when the id does not exist (or the value is unchanged).
    if (result.affectedRows === 0) {
      const [check] = await pool.query('SELECT delivery_id FROM deliveries WHERE delivery_id = ?', [id]);
      if (check.length === 0) {
        return res.status(404).json({ error: `Delivery ${id} does not exist` });
      }
    }

    const [rows] = await pool.query(
      `SELECT d.delivery_id, d.delivery_no, d.farmer_no, d.delivery_date, d.litres, d.rate, d.amount
         FROM deliveries d WHERE d.delivery_id = ?`,
      [id]
    );

    res.status(200).json({ message: 'Delivery updated', delivery: rows[0] });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/deliveries/:id - remove a delivery entered by mistake
async function deleteDelivery(req, res, next) {
  const id = Number(req.params.id);

  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'delivery id must be a whole number' });
  }

  try {
    const [result] = await pool.query('DELETE FROM deliveries WHERE delivery_id = ?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: `Delivery ${id} does not exist` });
    }

    // 204: it worked and there is nothing to send back.
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listDeliveries,
  createDelivery,
  updateDelivery,
  deleteDelivery,
  normaliseFarmerNo,
};
