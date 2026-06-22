const { Vehicle, Station, Charger } = require('../../database/models');

// --- Vehicles Logic ---

// Get all vehicles for current user
exports.getVehicles = async (req, res) => {
  const userId = req.headers['x-user-id'];
  try {
    const vehicles = await Vehicle.findAll({ where: { userId } });
    return res.status(200).json(vehicles);
  } catch (error) {
    console.error('Fetch vehicles error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// Add new vehicle for current user
exports.addVehicle = async (req, res) => {
  const userId = req.headers['x-user-id'];
  const { name, type, model, plateNumber, batteryCapacityKw, connectorType } = req.body;

  if (!name || !plateNumber || !batteryCapacityKw) {
    return res.status(400).json({ error: 'Vehicle name, plate number, and battery capacity are required.' });
  }

  try {
    const existingVehicle = await Vehicle.findOne({ where: { plateNumber } });
    if (existingVehicle) {
      return res.status(409).json({ error: 'A vehicle with this license plate is already registered.' });
    }

    const vehicle = await Vehicle.create({
      userId,
      name,
      type: type || '4W',
      model,
      plateNumber,
      batteryCapacityKw,
      connectorType: connectorType || 'CCS2'
    });

    return res.status(201).json({ message: 'Vehicle added successfully!', vehicle });
  } catch (error) {
    console.error('Add vehicle error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};


// --- Stations Logic ---

// List all stations
exports.getStations = async (req, res) => {
  try {
    const stations = await Station.findAll({
      include: [{ model: Charger, as: 'chargers' }]
    });
    return res.status(200).json(stations);
  } catch (error) {
    console.error('Fetch stations error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// Find nearby stations (Geospatial search using Haversine formula)
exports.getNearbyStations = async (req, res) => {
  const { lat, lng, radius = 10 } = req.query; // radius in km, default 10

  if (!lat || !lng) {
    return res.status(400).json({ error: 'Coordinates (lat, lng) are required to search nearby stations.' });
  }

  const userLat = parseFloat(lat);
  const userLng = parseFloat(lng);
  const maxDistance = parseFloat(radius);

  try {
    const stations = await Station.findAll({
      include: [{ model: Charger, as: 'chargers' }]
    });

    // Haversine formula to filter and calculate distance in JavaScript
    const calculateDistance = (lat1, lon1, lat2, lon2) => {
      const R = 6371; // Earth's radius in km
      const dLat = (lat2 - lat1) * (Math.PI / 180);
      const dLon = (lon2 - lon1) * (Math.PI / 180);
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * (Math.PI / 180)) *
          Math.cos(lat2 * (Math.PI / 180)) *
          Math.sin(dLon / 2) *
          Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return R * c; // Distance in km
    };

    const nearbyStations = stations
      .map(station => {
        const distance = calculateDistance(
          userLat,
          userLng,
          parseFloat(station.latitude),
          parseFloat(station.longitude)
        );
        return { ...station.toJSON(), distance: parseFloat(distance.toFixed(2)) };
      })
      .filter(station => station.distance <= maxDistance)
      .sort((a, b) => a.distance - b.distance); // sort by nearest first

    return res.status(200).json(nearbyStations);
  } catch (error) {
    console.error('Fetch nearby stations error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// Select a single station (detailed view with chargers)
exports.getStationById = async (req, res) => {
  const { id } = req.params;
  try {
    const station = await Station.findByPk(id, {
      include: [{ model: Charger, as: 'chargers' }]
    });

    if (!station) {
      return res.status(404).json({ error: 'Charging station not found.' });
    }

    return res.status(200).json(station);
  } catch (error) {
    console.error('Fetch station detail error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
