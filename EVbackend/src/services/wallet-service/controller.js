const { User, WalletTransaction, Invoice, Reward, ChargingSession } = require('../../database/models');
const crypto = require('crypto');

// Get wallet balance and transactions list
exports.getBalance = async (req, res) => {
  const userId = req.headers['x-user-id'];
  try {
    const user = await User.findByPk(userId, { attributes: ['walletBalance', 'name', 'phone'] });
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const transactions = await WalletTransaction.findAll({
      where: { userId },
      order: [['createdAt', 'DESC']]
    });

    return res.status(200).json({
      walletBalance: user.walletBalance,
      transactions
    });
  } catch (error) {
    console.error('Wallet balance fetch error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// Top-up wallet
exports.addMoney = async (req, res) => {
  const userId = req.headers['x-user-id'];
  const { amount } = req.body;

  if (!amount || parseFloat(amount) <= 0) {
    return res.status(400).json({ error: 'Amount must be greater than zero.' });
  }

  try {
    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const topUpAmount = parseFloat(amount);
    
    // Update balance
    user.walletBalance = parseFloat(user.walletBalance) + topUpAmount;
    await user.save();

    // Create transaction log
    const transaction = await WalletTransaction.create({
      userId,
      amount: topUpAmount,
      type: 'credit',
      description: 'Wallet top-up (simulated card payment)'
    });

    return res.status(200).json({
      message: 'Wallet topped up successfully!',
      newBalance: user.walletBalance,
      transaction
    });
  } catch (error) {
    console.error('Wallet top-up error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// Internal Microservice route: deduct charge from wallet
exports.deductWallet = async (req, res) => {
  const { userId, amount, description } = req.body;

  if (!userId || amount === undefined) {
    return res.status(400).json({ error: 'User ID and amount are required for deduction.' });
  }

  try {
    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const deductAmount = parseFloat(amount);
    
    // Check if sufficient balance
    if (parseFloat(user.walletBalance) < deductAmount) {
      // Allow overdraft for simulated app, but record negative balance or throw error
      console.warn(`[Wallet Service] User ${userId} has insufficient balance. Balance: ${user.walletBalance}, Bill: ${deductAmount}. Allowing negative/overdraft for demonstration.`);
    }

    user.walletBalance = parseFloat(user.walletBalance) - deductAmount;
    await user.save();

    const transaction = await WalletTransaction.create({
      userId,
      amount: deductAmount,
      type: 'debit',
      description: description || 'EV charging session deduction'
    });

    return res.status(200).json({
      success: true,
      message: 'Wallet balance deducted successfully.',
      remainingBalance: user.walletBalance,
      transaction
    });
  } catch (error) {
    console.error('Wallet deduction error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// Internal Microservice route: generate invoice
exports.createInvoice = async (req, res) => {
  const { sessionId, userId, amount, billingAddress } = req.body;

  if (!sessionId || !userId || amount === undefined) {
    return res.status(400).json({ error: 'Session ID, User ID, and amount are required.' });
  }

  try {
    const invoiceNumber = `INV-${new Date().toISOString().slice(0,10).replace(/-/g,'')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const invoice = await Invoice.create({
      sessionId,
      userId,
      invoiceNumber,
      amount,
      billingAddress: billingAddress || 'EV Super App Hub',
      pdfPath: `/invoices/${invoiceNumber}.pdf` // mockup path
    });

    return res.status(201).json({
      success: true,
      message: 'Invoice created successfully.',
      invoice
    });
  } catch (error) {
    console.error('Create invoice error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// Retrieve specific invoice
exports.getInvoice = async (req, res) => {
  const { id } = req.params;
  const userId = req.headers['x-user-id'];

  try {
    const invoice = await Invoice.findOne({
      where: { id, userId }
    });

    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found.' });
    }

    return res.status(200).json(invoice);
  } catch (error) {
    console.error('Get invoice error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// Internal Microservice route: Credit rewards points
exports.creditRewards = async (req, res) => {
  const { userId, points, reason } = req.body;

  if (!userId || !points) {
    return res.status(400).json({ error: 'User ID and reward points are required.' });
  }

  try {
    const reward = await Reward.create({
      userId,
      points: parseInt(points),
      reason: reason || 'Loyalty Reward points credited'
    });

    return res.status(201).json({
      success: true,
      message: 'Reward points credited successfully.',
      reward
    });
  } catch (error) {
    console.error('Credit rewards error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// Fetch reward points balance for current user
exports.getRewardsSummary = async (req, res) => {
  const userId = req.headers['x-user-id'];
  try {
    const rewards = await Reward.findAll({ where: { userId } });
    const totalPoints = rewards.reduce((sum, r) => sum + r.points, 0);

    return res.status(200).json({
      totalRewardsPoints: totalPoints,
      history: rewards
    });
  } catch (error) {
    console.error('Get rewards summary error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// GET /wallets/transactions — paginated transaction history
exports.getTransactions = async (req, res) => {
  const userId = req.headers['x-user-id'];
  const page  = parseInt(req.query.page)  || 1;
  const limit = parseInt(req.query.limit) || 20;
  const offset = (page - 1) * limit;

  try {
    const { count, rows } = await WalletTransaction.findAndCountAll({
      where: { userId },
      order: [['createdAt', 'DESC']],
      limit,
      offset
    });

    return res.status(200).json({
      total: count,
      page,
      totalPages: Math.ceil(count / limit),
      transactions: rows
    });
  } catch (error) {
    console.error('Get transactions error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// POST /wallets/pay — pay directly from wallet for a service/amount
exports.payFromWallet = async (req, res) => {
  const userId = req.headers['x-user-id'];
  const { amount, description } = req.body;

  if (!amount || parseFloat(amount) <= 0) {
    return res.status(400).json({ error: 'Amount must be greater than zero.' });
  }

  try {
    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const payAmount = parseFloat(amount);

    if (parseFloat(user.walletBalance) < payAmount) {
      return res.status(400).json({ error: 'Insufficient wallet balance.' });
    }

    user.walletBalance = parseFloat(user.walletBalance) - payAmount;
    await user.save();

    const transaction = await WalletTransaction.create({
      userId,
      amount: payAmount,
      type: 'debit',
      description: description || 'Wallet payment'
    });

    return res.status(200).json({
      message: 'Payment successful.',
      remainingBalance: user.walletBalance,
      transaction
    });
  } catch (error) {
    console.error('Pay from wallet error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// POST /admin/rewards/award — admin awards points to a user
exports.adminAwardRewards = async (req, res) => {
  const role = req.headers['x-user-role'];
  if (role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }

  const { userId, points, reason } = req.body;
  if (!userId || !points) {
    return res.status(400).json({ error: 'userId and points are required.' });
  }

  try {
    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const reward = await Reward.create({
      userId,
      points: parseInt(points),
      reason: reason || 'Admin awarded reward points'
    });

    return res.status(201).json({
      message: `${points} reward points awarded to user ${userId}.`,
      reward
    });
  } catch (error) {
    console.error('Admin award rewards error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// GET /invoices — list all invoices for current user
exports.listInvoices = async (req, res) => {
  const userId = req.headers['x-user-id'];
  const page  = parseInt(req.query.page)  || 1;
  const limit = parseInt(req.query.limit) || 20;
  const offset = (page - 1) * limit;

  try {
    const { count, rows } = await Invoice.findAndCountAll({
      where: { userId },
      include: [{ model: ChargingSession, as: 'session', attributes: ['startTime', 'endTime', 'energyConsumedKwh', 'totalCost'] }],
      order: [['createdAt', 'DESC']],
      limit,
      offset
    });

    return res.status(200).json({
      total: count,
      page,
      totalPages: Math.ceil(count / limit),
      invoices: rows
    });
  } catch (error) {
    console.error('List invoices error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// GET /invoices/:id — get single invoice detail
exports.getInvoiceById = async (req, res) => {
  const userId = req.headers['x-user-id'];
  const { id } = req.params;

  try {
    const invoice = await Invoice.findOne({
      where: { id, userId },
      include: [{ model: ChargingSession, as: 'session' }]
    });

    if (!invoice) return res.status(404).json({ error: 'Invoice not found.' });

    return res.status(200).json(invoice);
  } catch (error) {
    console.error('Get invoice by ID error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// GET /invoices/:id/pdf — mock PDF download response
exports.downloadInvoicePdf = async (req, res) => {
  const userId = req.headers['x-user-id'];
  const { id } = req.params;

  try {
    const invoice = await Invoice.findOne({ where: { id, userId } });
    if (!invoice) return res.status(404).json({ error: 'Invoice not found.' });

    // Simulated PDF response (in production, generate real PDF with pdfkit/puppeteer)
    return res.status(200).json({
      message: 'PDF download link generated (simulated).',
      invoiceNumber: invoice.invoiceNumber,
      downloadUrl: `${process.env.APP_URL || 'http://localhost:3000'}/invoices/${invoice.invoiceNumber}.pdf`,
      pdfPath: invoice.pdfPath
    });
  } catch (error) {
    console.error('Download invoice PDF error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// POST /admin/invoices/generate — admin manually generates invoice for a session
exports.adminGenerateInvoice = async (req, res) => {
  const role = req.headers['x-user-role'];
  if (role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }

  const { sessionId, userId, amount, billingAddress } = req.body;
  if (!sessionId || !userId || amount === undefined) {
    return res.status(400).json({ error: 'sessionId, userId, and amount are required.' });
  }

  try {
    // Check if invoice already exists for this session
    const existing = await Invoice.findOne({ where: { sessionId } });
    if (existing) {
      return res.status(409).json({ error: 'Invoice already exists for this session.', invoice: existing });
    }

    const invoiceNumber = `INV-${new Date().toISOString().slice(0,10).replace(/-/g,'')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const invoice = await Invoice.create({
      sessionId,
      userId,
      invoiceNumber,
      amount,
      billingAddress: billingAddress || 'EV Super App Hub',
      pdfPath: `/invoices/${invoiceNumber}.pdf`
    });

    return res.status(201).json({
      message: 'Invoice generated successfully.',
      invoice
    });
  } catch (error) {
    console.error('Admin generate invoice error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// GET /admin/dashboard/stats — platform-wide summary stats
exports.adminDashboardStats = async (req, res) => {
  const role = req.headers['x-user-role'];
  if (role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }

  try {
    const { Op, fn, col } = require('sequelize');
    const { User, WalletTransaction, ChargingSession, Invoice } = require('../../database/models');

    const [totalUsers, totalSessions, totalInvoices, revenueData] = await Promise.all([
      User.count(),
      ChargingSession.count(),
      Invoice.count(),
      Invoice.findOne({
        attributes: [[fn('SUM', col('amount')), 'totalRevenue']]
      })
    ]);

    const activeSessions = await ChargingSession.count({ where: { status: 'active' } });
    const completedSessions = await ChargingSession.count({ where: { status: 'completed' } });

    return res.status(200).json({
      totalUsers,
      totalSessions,
      activeSessions,
      completedSessions,
      totalInvoices,
      totalRevenue: parseFloat(revenueData?.dataValues?.totalRevenue || 0).toFixed(2)
    });
  } catch (error) {
    console.error('Admin dashboard stats error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// GET /admin/dashboard/revenue — daily revenue breakdown (last 30 days)
exports.adminDashboardRevenue = async (req, res) => {
  const role = req.headers['x-user-role'];
  if (role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }

  try {
    const { Op, fn, col, literal } = require('sequelize');

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const revenue = await Invoice.findAll({
      attributes: [
        [fn('DATE', col('createdAt')), 'date'],
        [fn('SUM', col('amount')), 'dailyRevenue'],
        [fn('COUNT', col('id')), 'invoiceCount']
      ],
      where: { createdAt: { [Op.gte]: thirtyDaysAgo } },
      group: [literal('DATE(createdAt)')],
      order: [[literal('DATE(createdAt)'), 'ASC']]
    });

    return res.status(200).json({
      period: 'Last 30 days',
      data: revenue
    });
  } catch (error) {
    console.error('Admin revenue error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// GET /admin/dashboard/sessions-today — all sessions started today
exports.adminSessionsToday = async (req, res) => {
  const role = req.headers['x-user-role'];
  if (role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }

  try {
    const { Op, fn, col, literal } = require('sequelize');

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const sessions = await ChargingSession.findAll({
      where: { startTime: { [Op.gte]: todayStart } },
      include: [
        { model: User, as: 'user', attributes: ['id', 'name', 'phone'] }
      ],
      order: [['startTime', 'DESC']]
    });

    return res.status(200).json({
      date: todayStart.toISOString().slice(0, 10),
      totalSessions: sessions.length,
      sessions
    });
  } catch (error) {
    console.error('Admin sessions today error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
