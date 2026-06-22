const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { connectDB } = require('../../config/db');
const routes = require('./routes');

const app = express();
const PORT = process.env.AUTH_SERVICE_PORT || 3001;

app.use(cors());
app.use(express.json());

// Mount routes
app.use('/auth', routes);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('[Auth Service Error]:', err.stack);
  res.status(500).json({ error: 'Something went wrong inside Auth Service' });
});

// Run server
app.listen(PORT, async () => {
  console.log(`🔐 Auth & User Service listening on port ${PORT}`);
});
