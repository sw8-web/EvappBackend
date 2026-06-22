const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/db');

const SlotBooking = sequelize.define('SlotBooking', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true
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
    allowNull: false
  },
  status: {
    type: DataTypes.ENUM('pending', 'confirmed', 'cancelled', 'completed', 'charging'),
    defaultValue: 'confirmed'
  },
  qrCode: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  totalAmount: {
    type: DataTypes.DECIMAL(10, 2),
    defaultValue: 0.00
  }
}, {
  tableName: 'slot_bookings'
});

module.exports = SlotBooking;
