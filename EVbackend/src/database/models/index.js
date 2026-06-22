const User = require('./User');
const Vehicle = require('./Vehicle');
const Station = require('./Station');
const Charger = require('./Charger');
const SlotBooking = require('./SlotBooking');
const ChargingSession = require('./ChargingSession');
const WalletTransaction = require('./WalletTransaction');
const Reward = require('./Reward');
const Invoice = require('./Invoice');

// --- Associations ---

// User <-> Vehicle
User.hasMany(Vehicle, { foreignKey: 'userId', as: 'vehicles' });
Vehicle.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// User <-> SlotBooking
User.hasMany(SlotBooking, { foreignKey: 'userId', as: 'bookings' });
SlotBooking.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// User <-> ChargingSession
User.hasMany(ChargingSession, { foreignKey: 'userId', as: 'sessions' });
ChargingSession.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// User <-> WalletTransaction
User.hasMany(WalletTransaction, { foreignKey: 'userId', as: 'transactions' });
WalletTransaction.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// User <-> Reward
User.hasMany(Reward, { foreignKey: 'userId', as: 'rewards' });
Reward.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// User <-> Invoice
User.hasMany(Invoice, { foreignKey: 'userId', as: 'invoices' });
Invoice.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// Station <-> Charger
Station.hasMany(Charger, { foreignKey: 'stationId', as: 'chargers' });
Charger.belongsTo(Station, { foreignKey: 'stationId', as: 'station' });

// Charger <-> SlotBooking
Charger.hasMany(SlotBooking, { foreignKey: 'chargerId', as: 'bookings' });
SlotBooking.belongsTo(Charger, { foreignKey: 'chargerId', as: 'charger' });

// Charger <-> ChargingSession
Charger.hasMany(ChargingSession, { foreignKey: 'chargerId', as: 'sessions' });
ChargingSession.belongsTo(Charger, { foreignKey: 'chargerId', as: 'charger' });

// SlotBooking <-> ChargingSession
SlotBooking.hasOne(ChargingSession, { foreignKey: 'bookingId', as: 'session' });
ChargingSession.belongsTo(SlotBooking, { foreignKey: 'bookingId', as: 'booking' });

// ChargingSession <-> Invoice
ChargingSession.hasOne(Invoice, { foreignKey: 'sessionId', as: 'invoice' });
Invoice.belongsTo(ChargingSession, { foreignKey: 'sessionId', as: 'session' });

module.exports = {
  User,
  Vehicle,
  Station,
  Charger,
  SlotBooking,
  ChargingSession,
  WalletTransaction,
  Reward,
  Invoice
};
