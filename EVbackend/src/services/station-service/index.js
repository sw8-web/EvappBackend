const express = require('express');
const cors = require('cors');
require('dotenv').config();
const routes = require('./routes');

const app = express();
const PORT = process.env.STATION_SERVICE_PORT || 3002;

app.use(cors());
app.use(express.json());

// Mount routes at the root, since the gateway forwards `/stations...` and `/vehicles...` here
app.use('/', routes);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('[Station Service Error]:', err.stack);
  res.status(500).json({ error: 'Something went wrong inside Station Service' });
});

app.listen(PORT, () => {
  console.log(`🚗 Station & Vehicle Service listening on port ${PORT}`);
});
