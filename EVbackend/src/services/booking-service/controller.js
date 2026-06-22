const { SlotBooking, Charger, ChargingSession, Station } = require('../../database/models');
const { Op } = require('sequelize');
const crypto = require('crypto');

const WALLET_SERVICE_URL = `http://localhost:${process.env.WALLET_SERVICE_PORT || 3004}`;

// Step 11: Book a charger slot
exports.bookSlot = async (req, res) => {
  const userId = req.headers['x-user-id'];
  const { chargerId, startTime, endTime } = req.body;

  if (!chargerId || !startTime || !endTime) {
    return res.status(400).json({ error: 'Charger ID, start time, and end time are required.' });
  }

  try {
    const charger = await Charger.findByPk(chargerId);
    if (!charger) {
      return res.status(404).json({ error: 'Charger not found.' });
    }

    if (charger.status === 'maintenance') {
      return res.status(400).json({ error: 'Charger is currently under maintenance.' });
    }

    const start = new Date(startTime);
    const end = new Date(endTime);

    if (start >= end) {
      return res.status(400).json({ error: 'Start time must be before end time.' });
    }

    // Check for conflicting confirmed/charging bookings for this charger
    const conflict = await SlotBooking.findOne({
      where: {
        chargerId,
        status: { [Op.in]: ['confirmed', 'charging'] },
        [Op.or]: [
          {
            startTime: { [Op.between]: [start, end] }
          },
          {
            endTime: { [Op.between]: [start, end] }
          },
          {
            [Op.and]: [
              { startTime: { [Op.lte]: start } },
              { endTime: { [Op.gte]: end } }
            ]
          }
        ]
      }
    });

    if (conflict) {
      return res.status(409).json({ error: 'This time slot is already booked for this charger.' });
    }

    // Generate QR payload
    const qrPayload = `EVAPP_QR_${chargerId}_${crypto.randomBytes(6).toString('hex').toUpperCase()}`;

    // Calculate duration in hours to estimate holding cost (optional)
    const durationHours = (end - start) / (1000 * 60 * 60);
    const estimatedCost = parseFloat((durationHours * charger.powerRatingKW * charger.ratePerKwh).toFixed(2));

    const booking = await SlotBooking.create({
      userId,
      chargerId,
      startTime: start,
      endTime: end,
      qrCode: qrPayload,
      status: 'confirmed',
      totalAmount: estimatedCost
    });

    return res.status(201).json({
      message: 'Booking confirmed successfully!',
      booking
    });
  } catch (error) {
    console.error('Book slot error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// Step 12: Get booking details
exports.getBooking = async (req, res) => {
  const { id } = req.params;
  const userId = req.headers['x-user-id'];

  try {
    const booking = await SlotBooking.findOne({
      where: { id, userId },
      include: [
        {
          model: Charger,
          as: 'charger',
          include: [{ model: Station, as: 'station' }]
        }
      ]
    });

    if (!booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }

    return res.status(200).json(booking);
  } catch (error) {
    console.error('Get booking error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// Step 13 & 14: Scan QR and start charging session
exports.scanQr = async (req, res) => {
  const userId = req.headers['x-user-id'];
  const { qrCode } = req.body;

  if (!qrCode) {
    return res.status(400).json({ error: 'QR Code payload is required.' });
  }

  try {
    // Look up booking by QR
    const booking = await SlotBooking.findOne({
      where: { qrCode, userId, status: 'confirmed' }
    });

    if (!booking) {
      return res.status(404).json({ error: 'No active confirmed booking found for this QR code.' });
    }

    const charger = await Charger.findByPk(booking.chargerId);
    if (!charger) {
      return res.status(404).json({ error: 'Charger associated with booking not found.' });
    }

    // Update statuses
    booking.status = 'charging';
    await booking.save();

    charger.status = 'charging';
    await charger.save();

    // Create charging session
    const session = await ChargingSession.create({
      bookingId: booking.id,
      userId,
      chargerId: charger.id,
      startTime: new Date(),
      initialSoC: 20.00, // starting from 20%
      status: 'active'
    });

    return res.status(201).json({
      message: 'QR verified. Charging session initiated!',
      session,
      chargerDetails: {
        name: charger.name,
        type: charger.type,
        ratePerKwh: charger.ratePerKwh
      }
    });
  } catch (error) {
    console.error('QR Scan error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// Step 16, 17, 18, 19, 20 & 21: Stop charging, compute bill, deduct wallet, invoice & rewards
exports.stopCharging = async (req, res) => {
  const userId = req.headers['x-user-id'];
  const { sessionId } = req.body;

  if (!sessionId) {
    return res.status(400).json({ error: 'Session ID is required to stop charging.' });
  }

  try {
    const session = await ChargingSession.findOne({
      where: { id: sessionId, userId, status: 'active' }
    });

    if (!session) {
      return res.status(404).json({ error: 'No active charging session found.' });
    }

    const charger = await Charger.findByPk(session.chargerId);
    const booking = await SlotBooking.findByPk(session.bookingId);

    // Stop charging calculation (simulate final stats if WebSocket didn't finish it)
    const now = new Date();
    const durationMs = now - session.startTime;
    const durationHours = Math.max(0.01, durationMs / (1000 * 60 * 60)); // minimum 36 seconds (0.01h)
    
    // Simulate energy consumed if not already populated by simulation: e.g. 30 kWh/hr rate
    const finalEnergy = session.energyConsumedKwh > 0 
      ? parseFloat(session.energyConsumedKwh) 
      : parseFloat((durationHours * charger.powerRatingKW).toFixed(2));
      
    const finalSoC = session.finalSoC > 20 
      ? parseFloat(session.finalSoC) 
      : Math.min(100.00, 20.00 + (durationHours * 100)); // simple simulation

    const rate = parseFloat(charger.ratePerKwh);
    const totalCost = parseFloat((finalEnergy * rate).toFixed(2));

    // Update session
    session.endTime = now;
    session.finalSoC = finalSoC;
    session.energyConsumedKwh = finalEnergy;
    session.totalCost = totalCost;
    session.status = 'completed';
    await session.save();

    // Update charger and booking status
    charger.status = 'available';
    await charger.save();

    booking.status = 'completed';
    booking.totalAmount = totalCost;
    await booking.save();

    console.log(`[Booking Service] Inter-service calls starting to Wallet Service on ${WALLET_SERVICE_URL}...`);

    // --- INTER-SERVICE HTTP CALLS TO WALLET SERVICE ---

    // 1. Deduct Wallet Balance
    let walletResult = { success: false, message: 'Deduction skipped' };
    try {
      const deductResponse = await fetch(`${WALLET_SERVICE_URL}/wallets/deduct`, {
        method: 'POST',
        headers: { 
          'content-type': 'application/json',
          'authorization': req.headers['authorization'] || ''
        },
        body: JSON.stringify({
          userId,
          amount: totalCost,
          description: `EV Charging Session #${session.id} payment`
        })
      });
      walletResult = await deductResponse.json();
    } catch (e) {
      console.error('Wallet deduction service failed:', e.message);
    }

    // 2. Generate Invoice
    let invoiceResult = { success: false };
    try {
      const invoiceResponse = await fetch(`${WALLET_SERVICE_URL}/wallets/invoice`, {
        method: 'POST',
        headers: { 
          'content-type': 'application/json',
          'authorization': req.headers['authorization'] || ''
        },
        body: JSON.stringify({
          sessionId: session.id,
          userId,
          amount: totalCost,
          billingAddress: 'Delhi NCR EV Station Hub'
        })
      });
      invoiceResult = await invoiceResponse.json();
    } catch (e) {
      console.error('Invoice service failed:', e.message);
    }

    // 3. Credit Rewards (1 point per kWh charged)
    let rewardResult = { success: false };
    try {
      const rewardPoints = Math.round(finalEnergy);
      const rewardResponse = await fetch(`${WALLET_SERVICE_URL}/wallets/rewards`, {
        method: 'POST',
        headers: { 
          'content-type': 'application/json',
          'authorization': req.headers['authorization'] || ''
        },
        body: JSON.stringify({
          userId,
          points: rewardPoints > 0 ? rewardPoints : 5, // minimum 5 points
          reason: `Charged ${finalEnergy} kWh at ${charger.name}`
        })
      });
      rewardResult = await rewardResponse.json();
    } catch (e) {
      console.error('Rewards service failed:', e.message);
    }

    return res.status(200).json({
      message: 'Charging session stopped and finalized successfully.',
      session,
      payment: walletResult,
      invoice: invoiceResult,
      rewards: rewardResult
    });
  } catch (error) {
    console.error('Stop charging error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
