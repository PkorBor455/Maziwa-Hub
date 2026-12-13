const { farmers, deliveries, nextId } = require('../data/store');

// GET /api/deliveries - list all deliveries (login required)
function listDeliveries(req, res) {
  res.status(200).json(deliveries);
}

// POST /api/deliveries - record one delivery
function createDelivery(req, res) {
  const { farmerId, litres } = req.body || {};

  // 1. The litres value must be a number greater than zero.
  const litresValue = Number(litres);
  if (litres === undefined || litres === null || litres === '' || Number.isNaN(litresValue)) {
    return res.status(400).json({ error: 'litres is required and must be a number' });
  }
  if (litresValue <= 0) {
    return res.status(400).json({ error: 'litres must be greater than zero' });
  }

  // 2. The farmer must exist before we store the delivery.
  const farmer = farmers.find((f) => f.id === Number(farmerId));
  if (!farmer) {
    return res.status(404).json({ error: `Farmer ${farmerId} does not exist` });
  }

  // 3. Save and answer with 201 Created.
  const delivery = { id: nextId(), farmerId: farmer.id, litres: litresValue };
  deliveries.push(delivery);

  res.status(201).json({ message: 'Delivery saved', delivery });
}

module.exports = { listDeliveries, createDelivery };
