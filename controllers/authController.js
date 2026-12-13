require('dotenv').config({ quiet: true });
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const ROLES = ['farmer', 'clerk', 'manager'];

// POST /api/auth/register
// body: { phone, password, role, farmerNo (only for a farmer) }
async function register(req, res, next) {
  const { phone, password, role, farmerNo } = req.body || {};

  if (!phone || !password || !role) {
    return res.status(400).json({ error: 'phone, password and role are required' });
  }
  if (!/^0\d{9}$/.test(String(phone))) {
    return res.status(400).json({ error: 'phone must be 10 digits starting with 0, e.g. 0700000111' });
  }
  if (String(password).length < 8) {
    return res.status(400).json({ error: 'password must be at least 8 characters' });
  }
  if (!ROLES.includes(role)) {
    return res.status(400).json({ error: `role must be one of: ${ROLES.join(', ')}` });
  }
  if (role === 'farmer' && !farmerNo) {
    return res.status(400).json({ error: 'a farmer login needs farmerNo, e.g. F012' });
  }
  if (role !== 'farmer' && farmerNo) {
    return res.status(400).json({ error: 'only a farmer login has a farmerNo' });
  }

  try {
    if (role === 'farmer') {
      const [farmers] = await pool.query(
        'SELECT farmer_no FROM farmers WHERE farmer_no = ?',
        [String(farmerNo).toUpperCase()]
      );
      if (farmers.length === 0) {
        return res.status(404).json({ error: `Farmer ${farmerNo} does not exist` });
      }
    }

    // Hash before saving. The password itself is never stored.
    const passwordHash = await bcrypt.hash(String(password), 10);

    const [result] = await pool.query(
      'INSERT INTO users (phone, password_hash, role, farmer_no) VALUES (?, ?, ?, ?)',
      [phone, passwordHash, role, role === 'farmer' ? String(farmerNo).toUpperCase() : null]
    );

    res.status(201).json({
      message: 'User registered',
      user: {
        user_id: result.insertId,
        phone,
        role,
        farmer_no: role === 'farmer' ? String(farmerNo).toUpperCase() : null,
      },
    });
  } catch (err) {
    // 1062 = duplicate key, here a phone that is already registered.
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'That phone number is already registered' });
    }
    next(err);
  }
}

// POST /api/auth/login
// body: { phone, password }
async function login(req, res, next) {
  const { phone, password } = req.body || {};

  if (!phone || !password) {
    return res.status(400).json({ error: 'phone and password are required' });
  }

  try {
    // Placeholders: the value can never change the SQL statement.
    const [rows] = await pool.query(
      'SELECT user_id, phone, password_hash, role, farmer_no FROM users WHERE phone = ?',
      [phone]
    );

    // Same answer for "no such phone" and "wrong password", so nobody can
    // use the message to find out which phones have accounts.
    const sameMessage = { error: 'Wrong phone number or password' };
    if (rows.length === 0) {
      return res.status(401).json(sameMessage);
    }

    const user = rows[0];
    const passwordOk = await bcrypt.compare(String(password), user.password_hash);
    if (!passwordOk) {
      return res.status(401).json(sameMessage);
    }

    const token = jwt.sign(
      { sub: user.user_id, role: user.role, farmerNo: user.farmer_no },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '1h' }
    );

    res.status(200).json({
      token,
      expiresIn: process.env.JWT_EXPIRES_IN || '1h',
      user: {
        user_id: user.user_id,
        phone: user.phone,
        role: user.role,
        farmer_no: user.farmer_no,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login };
