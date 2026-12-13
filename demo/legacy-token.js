// Makes a token signed with the old hard-coded secret, so the legacy app can be tested.
// Usage: node demo/legacy-token.js
const jwt = require('jsonwebtoken');

console.log(jwt.sign({ id: 1 }, '12345', { expiresIn: '1h' }));
