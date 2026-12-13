const express = require('express');
const { register, login } = require('../controllers/authController');

const router = express.Router();

// These two routes are public on purpose: you cannot send a token before you have one.
router.post('/register', register);
router.post('/login', login);

module.exports = router;
