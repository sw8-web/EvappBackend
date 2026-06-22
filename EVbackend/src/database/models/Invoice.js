const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/db');

const Invoice = sequelize.define('Invoice', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true
  },
  sessionId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'charging_sessions',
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
  invoiceNumber: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  amount: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  billingAddress: {
    type: DataTypes.STRING,
    allowNull: true
  },
  pdfPath: {
    type: DataTypes.STRING,
    allowNull: true
  }
}, {
  tableName: 'invoices'
});

module.exports = Invoice;
