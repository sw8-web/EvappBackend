const express = require('express');
const router = express.Router();
const controller = require('./controller');

// Vehicle routes
router.get('/vehicles', controller.getVehicles);
router.post('/vehicles', controller.addVehicle);

// Station routes
router.get('/stations/nearby', controller.getNearbyStations); // Specific route first
router.get('/stations', controller.getStations);
router.get('/stations/:id', controller.getStationById);

module.exports = router;
