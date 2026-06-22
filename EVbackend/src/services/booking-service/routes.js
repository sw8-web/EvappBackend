const express = require('express');
const router = express.Router();
const controller = require('./controller');

router.post('/book', controller.bookSlot);
router.post('/scan-qr', controller.scanQr);
router.post('/stop', controller.stopCharging);
router.get('/:id', controller.getBooking);

module.exports = router;
