require('dotenv').config({ quiet: true });
const mysql = require('mysql2/promise');

// One shared pool for the whole server. Credentials come from .env,
// never from code, so they are not pushed to GitHub.
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'maziwahub',
  waitForConnections: true,
  connectionLimit: 10,
  // Return DATE columns as "2026-10-01" instead of a JS Date in another time zone.
  dateStrings: true,
});

module.exports = pool;
