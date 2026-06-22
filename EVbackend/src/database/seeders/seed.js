const bcrypt = require('bcryptjs');
const { sequelize } = require('../../config/db');
const {
  User,
  Vehicle,
  Station,
  Charger,
  SlotBooking,
  ChargingSession,
  WalletTransaction,
  Reward,
  Invoice
} = require('../models');

const seedDatabase = async () => {
  try {
    console.log('Syncing database tables...');
    // force: true will drop existing tables and recreate them
    await sequelize.sync({ force: true });
    console.log('Tables synced successfully.');

    console.log('Seeding demo data...');

    // 1. Seed Users
    const passwordHash = await bcrypt.hash('password123', 10);
    const testUser = await User.create({
      name: 'Rohan Sharma',
      email: 'rohan@example.com',
      phone: '9876543210',
      passwordHash,
      role: 'user',
      walletBalance: 500.00
    });

    const testAdmin = await User.create({
      name: 'Admin User',
      email: 'admin@evapp.com',
      phone: '9999999999',
      passwordHash,
      role: 'admin',
      walletBalance: 0.00
    });

    console.log('Users seeded.');

    // 2. Seed Vehicle for Rohan
    const rohanVehicle = await Vehicle.create({
      userId: testUser.id,
      name: 'Nexon EV Max',
      type: '4W',
      model: 'XZ+ Lux',
      plateNumber: 'DL3CA1234',
      batteryCapacityKw: 40.5,
      connectorType: 'CCS2'
    });
    console.log('Vehicles seeded.');

    // 3. Seed Stations
    const station1 = await Station.create({
      name: 'Tata Power Charging Station - Connaught Place',
      address: 'Block H, Connaught Place, New Delhi, Delhi 110001',
      latitude: 28.6299,
      longitude: 77.2183,
      rating: 4.8,
      status: 'active',
      image: 'https://images.unsplash.com/photo-1563720223185-11003d516935?w=500'
    });

    const station2 = await Station.create({
      name: 'Jio-bp Pulse Charging Hub - Saket',
      address: 'District Centre, Sector 6, Saket, New Delhi, Delhi 110017',
      latitude: 28.5284,
      longitude: 77.2198,
      rating: 4.6,
      status: 'active',
      image: 'https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=500'
    });

    const station3 = await Station.create({
      name: 'Zeon Charging - Aerocity',
      address: 'Asset No. 4, Aerocity, New Delhi, Delhi 110037',
      latitude: 28.5562,
      longitude: 77.1223,
      rating: 4.9,
      status: 'active',
      image: 'https://images.unsplash.com/photo-1620714223084-8fcacc6dfd8d?w=500'
    });

    console.log('Stations seeded.');

    // 4. Seed Chargers for Station 1 (Connaught Place)
    const charger1_1 = await Charger.create({
      stationId: station1.id,
      name: 'Gun 1 - DC Fast Charger',
      type: 'DC',
      connectorType: 'CCS2',
      powerRatingKW: 60,
      ratePerKwh: 18.50,
      status: 'available'
    });

    const charger1_2 = await Charger.create({
      stationId: station1.id,
      name: 'Gun 2 - AC Type 2 Charger',
      type: 'AC',
      connectorType: 'Type2',
      powerRatingKW: 22,
      ratePerKwh: 12.00,
      status: 'available'
    });

    // Seed Chargers for Station 2 (Saket)
    const charger2_1 = await Charger.create({
      stationId: station2.id,
      name: 'Gun 1 - DC Super Charger',
      type: 'DC',
      connectorType: 'CCS2',
      powerRatingKW: 120,
      ratePerKwh: 22.00,
      status: 'available'
    });

    const charger2_2 = await Charger.create({
      stationId: station2.id,
      name: 'Gun 2 - GB/T Fast Charger',
      type: 'DC',
      connectorType: 'GB/T',
      powerRatingKW: 50,
      ratePerKwh: 15.00,
      status: 'available'
    });

    // Seed Chargers for Station 3 (Aerocity)
    const charger3_1 = await Charger.create({
      stationId: station3.id,
      name: 'Gun 1 - CCS2 Ultra Fast',
      type: 'DC',
      connectorType: 'CCS2',
      powerRatingKW: 150,
      ratePerKwh: 24.50,
      status: 'available'
    });

    console.log('Chargers seeded.');
    console.log('Database seeding successfully complete.');
    process.exit(0);
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  }
};

// If run directly
if (require.main === module) {
  seedDatabase();
}

module.exports = seedDatabase;
