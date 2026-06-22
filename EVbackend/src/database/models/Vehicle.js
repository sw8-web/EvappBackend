const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/db');

const Vehicle = sequelize.define('Vehicle', {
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
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  type: {
    type: DataTypes.ENUM('2W', '3W', '4W'),
    defaultValue: '4W'
  },
  model: {
    type: DataTypes.STRING,
    allowNull: true
  },
  plateNumber: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  batteryCapacityKw: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: false
  },
  connectorType: {
    type: DataTypes.ENUM('CCS2', 'CHAdeMO', 'Type2', 'GB/T'),
    defaultValue: 'CCS2'
  }
}, {
  tableName: 'vehicles'
});

module.exports = Vehicle;
