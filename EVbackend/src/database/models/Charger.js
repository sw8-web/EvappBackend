const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/db');

const Charger = sequelize.define('Charger', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true
  },
  stationId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'stations',
      key: 'id'
    },
    onDelete: 'CASCADE'
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  type: {
    type: DataTypes.ENUM('AC', 'DC'),
    defaultValue: 'DC'
  },
  connectorType: {
    type: DataTypes.ENUM('CCS2', 'CHAdeMO', 'Type2', 'GB/T'),
    defaultValue: 'CCS2'
  },
  powerRatingKW: {
    type: DataTypes.INTEGER,
    defaultValue: 50
  },
  ratePerKwh: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: false
  },
  status: {
    type: DataTypes.ENUM('available', 'charging', 'maintenance'),
    defaultValue: 'available'
  }
}, {
  tableName: 'chargers'
});

module.exports = Charger;
