const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/db');

const ChargingSession = sequelize.define('ChargingSession', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true
  },
  bookingId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'slot_bookings',
      key: 'id'
    },
    onDelete: 'CASCADE'
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'users',
      key: 'id'
    },
    onDelete: 'CASCADE'
  },
  chargerId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'chargers',
      key: 'id'
    },
    onDelete: 'CASCADE'
  },
  startTime: {
    type: DataTypes.DATE,
    allowNull: false
  },
  endTime: {
    type: DataTypes.DATE,
    allowNull: true
  },
  initialSoC: {
    type: DataTypes.DECIMAL(5, 2),
    defaultValue: 20.00
  },
  finalSoC: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: true
  },
  energyConsumedKwh: {
    type: DataTypes.DECIMAL(6, 2),
    defaultValue: 0.00
  },
  totalCost: {
    type: DataTypes.DECIMAL(10, 2),
    defaultValue: 0.00
  },
  status: {
    type: DataTypes.ENUM('active', 'completed'),
    defaultValue: 'active'
  }
}, {
  tableName: 'charging_sessions'
});

module.exports = ChargingSession;
