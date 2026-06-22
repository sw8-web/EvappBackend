const express = require('express');
const cors = require('cors');
require('dotenv').config();
const routes = require('./routes');

const app = express();
const PORT = process.env.WALLET_SERVICE_PORT || 3004;

app.use(cors());
app.use(express.json());

// Mount all routes under their gateway-compatible prefixes
app.use('/wallets',  routes);   // /wallets/balance, /wallets/transactions, /wallets/pay ...
app.use('/invoices', routes);   // /invoices, /invoices/:id, /invoices/:id/pdf
app.use('/admin',    routes);   // /admin/rewards/award, /admin/dashboard/stats ...

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('[Wallet Service Error]:', err.stack);
  res.status(500).json({ error: 'Something went wrong inside Wallet Service' });
});

app.listen(PORT, () => {
  console.log(`💳 Wallet, Billing & Reward Service listening on port ${PORT}`);
});
