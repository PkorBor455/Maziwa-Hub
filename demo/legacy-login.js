// The previous student's login route, kept only to test the problems in Task 4.
// Run it with:  node demo/legacy-login.js     (listens on port 3002)
// It uses its own copy table, legacy_users, so the real users table is never touched.
require('dotenv').config({ quiet: true });
const express = require('express');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const app = express();
app.use(express.json());

async function prepare() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS legacy_users (
      id       INT AUTO_INCREMENT PRIMARY KEY,
      name     VARCHAR(60) NOT NULL,
      phone    CHAR(10)    NOT NULL,
      password VARCHAR(60) NOT NULL,
      role     ENUM('farmer','clerk','manager') NOT NULL
    ) ENGINE = InnoDB
  `);

  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM legacy_users');
  if (total === 0) {
    await pool.query(
      `INSERT INTO legacy_users (name, phone, password, role) VALUES
         ('Wafula Simiyu',  '0700000111', 'maziwa1234', 'farmer'),
         ('Naliaka Wekesa', '0700000222', 'maziwa1234', 'farmer'),
         ('Achieng Manager','0722222222', 'managerpass1', 'manager')`
    );
  }
}

// This is the old code almost word for word: string concatenation, plain text
// password, hard-coded secret, no expiry, and the whole row sent to the browser.
app.post('/api/login', async (req, res) => {
  const { phone, password } = req.body;
  const [rows] = await pool.query(
    "SELECT * FROM legacy_users WHERE phone = '" + phone +
    "' AND password = '" + password + "'");
  if (rows.length > 0) {
    const token = jwt.sign({ id: rows[0].id }, '12345');
    res.json({ token: token, user: rows[0] });
  } else {
    res.status(401).json({ error: 'Wrong phone or password' });
  }
});

prepare()
  .then(() => app.listen(3002, () => console.log('legacy login on http://localhost:3002')))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
