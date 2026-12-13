// Temporary in-memory data for Task 1. Task 2 moves this data into MySQL.
const farmers = [
  { id: 12, farmerNo: 'F012', name: 'Wafula Simiyu' },
  { id: 47, farmerNo: 'F047', name: 'Naliaka Wekesa' },
  { id: 88, farmerNo: 'F088', name: 'Makokha Juma' },
];

const deliveries = [];

let nextId = 1;

module.exports = { farmers, deliveries, nextId: () => nextId++ };
