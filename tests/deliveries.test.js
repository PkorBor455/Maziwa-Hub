// Tests for POST /api/deliveries. Run with: npm test
// These tests use the real maziwahub database and delete what they insert.
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-for-jest';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const { createApp } = require('../app');
const pool = require('../config/db');

const app = createApp();

// A clerk token, built the same way the login route builds it.
const token = jwt.sign(
  { sub: 3, role: 'clerk', farmerNo: null },
  process.env.JWT_SECRET,
  { expiresIn: '1h' }
);

// A date far from October 2026, so the monthly reports are not changed by the tests.
const TEST_DATE = '2027-01-15';
const insertedIds = [];

afterAll(async () => {
  if (insertedIds.length > 0) {
    await pool.query('DELETE FROM deliveries WHERE delivery_id IN (?)', [insertedIds]);
  }
  await pool.end();
});

describe('POST /api/deliveries', () => {
  test('saves a correct delivery and answers 201', async () => {
    const res = await request(app)
      .post('/api/deliveries')
      .set('Authorization', `Bearer ${token}`)
      .send({ farmerNo: 'F012', litres: 20, deliveryDate: TEST_DATE });

    expect(res.status).toBe(201);
    expect(res.body.message).toBe('Delivery saved');
    expect(res.body.delivery.farmer_no).toBe('F012');
    expect(res.body.delivery.litres).toBe(20);
    // F012 collects at Kimilili, where the rate is 52 shillings.
    expect(res.body.delivery.rate).toBe(52);
    expect(res.body.delivery.amount).toBe(1040);

    insertedIds.push(res.body.delivery.delivery_id);
  });

  test('rejects a missing litres value with 400', async () => {
    const res = await request(app)
      .post('/api/deliveries')
      .set('Authorization', `Bearer ${token}`)
      .send({ farmerNo: 'F012', deliveryDate: TEST_DATE });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('litres is required and must be a number');
  });

  test('rejects negative litres with 400', async () => {
    const res = await request(app)
      .post('/api/deliveries')
      .set('Authorization', `Bearer ${token}`)
      .send({ farmerNo: 'F012', litres: -5, deliveryDate: TEST_DATE });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('litres must be greater than zero');
  });

  test('rejects a request without a token with 401', async () => {
    const res = await request(app)
      .post('/api/deliveries')
      .send({ farmerNo: 'F012', litres: 20, deliveryDate: TEST_DATE });

    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/log in/i);
  });

  test('rejects a farmer that does not exist with 404', async () => {
    const res = await request(app)
      .post('/api/deliveries')
      .set('Authorization', `Bearer ${token}`)
      .send({ farmerNo: 'F999', litres: 20, deliveryDate: TEST_DATE });

    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Farmer F999 does not exist');
  });
});
