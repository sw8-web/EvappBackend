const express = require('express');
const router = express.Router();
const controller = require('./controller');

// ── Wallet endpoints ──────────────────────────────────────────────────
router.get('/balance',       controller.getBalance);
router.get('/transactions',  controller.getTransactions);
router.post('/add',          controller.addMoney);
router.post('/pay',          controller.payFromWallet);
router.post('/deduct',       controller.deductWallet);      // Internal microservice

// ── Invoice endpoints ─────────────────────────────────────────────────
router.get('/invoices',            controller.listInvoices);
router.get('/invoices/:id',        controller.getInvoiceById);
router.get('/invoices/:id/pdf',    controller.downloadInvoicePdf);
router.post('/invoice',            controller.createInvoice);           // Internal microservice
router.get('/invoice/:id',         controller.getInvoice);              // kept for backward compat

// ── Reward endpoints ──────────────────────────────────────────────────
router.get('/rewards',             controller.getRewardsSummary);
router.post('/rewards',            controller.creditRewards);           // Internal microservice

// ── Admin endpoints ───────────────────────────────────────────────────
router.post('/admin/rewards/award',     controller.adminAwardRewards);
router.post('/admin/invoices/generate', controller.adminGenerateInvoice);
router.get('/admin/dashboard/stats',    controller.adminDashboardStats);
router.get('/admin/dashboard/revenue',  controller.adminDashboardRevenue);
router.get('/admin/dashboard/sessions-today', controller.adminSessionsToday);

module.exports = router;
