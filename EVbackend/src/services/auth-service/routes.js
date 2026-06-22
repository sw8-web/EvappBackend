const express = require('express');
const router = express.Router();
const controller = require('./controller');

router.get('/health', controller.health);
router.post('/register', controller.register);
router.post('/login', controller.login);
router.post('/verify-otp', controller.verifyOtp);
router.get('/profile', controller.getProfile);
router.put('/profile', controller.updateProfile);

module.exports = router;
