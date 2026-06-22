const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
require('dotenv').config();
const routes = require('./routes');
const { ChargingSession, Charger } = require('../../database/models');

const app = express();
const PORT = process.env.BOOKING_SERVICE_PORT || 3003;

app.use(cors());
app.use(express.json());

// Mount bookings router
app.use('/bookings', routes);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('[Booking Service Error]:', err.stack);
  res.status(500).json({ error: 'Something went wrong inside Booking Service' });
});

// Create HTTP Server
const server = http.createServer(app);

// Attach WebSocket Server
const wss = new WebSocket.Server({ server });

wss.on('connection', (ws) => {
  console.log('[WebSocket] Client connected for live telemetry');
  let simulationInterval = null;

  ws.on('message', async (messageString) => {
    try {
      const message = JSON.parse(messageString);
      
      if (message.type === 'subscribe') {
        const { sessionId } = message;
        if (!sessionId) {
          return ws.send(JSON.stringify({ type: 'error', message: 'sessionId is required to subscribe.' }));
        }

        console.log(`[WebSocket] Subscribed to live telemetry for Session ID: ${sessionId}`);
        
        // Clear any existing simulation interval for this socket connection
        if (simulationInterval) clearInterval(simulationInterval);

        // Fetch session from database
        let session = await ChargingSession.findByPk(sessionId, {
          include: [{ model: Charger, as: 'charger' }]
        });

        if (!session || session.status !== 'active') {
          return ws.send(JSON.stringify({ type: 'error', message: 'Active session not found.' }));
        }

        let currentSoC = parseFloat(session.initialSoC || 20.00);
        let energyConsumed = parseFloat(session.energyConsumedKwh || 0.00);
        const chargerRate = parseFloat(session.charger.ratePerKwh);
        const chargingSpeedKw = parseFloat(session.charger.powerRatingKW); // e.g. 60kW, 120kW

        ws.send(JSON.stringify({
          type: 'status',
          message: 'Connected to live charging stream.',
          data: { soc: currentSoC, energy: energyConsumed, cost: session.totalCost, status: 'started' }
        }));

        // Start background simulation loop (updates DB and sends payload every 2 seconds)
        simulationInterval = setInterval(async () => {
          try {
            // Check if session has been closed in the database by other processes (e.g., stop charging HTTP endpoint)
            const freshSessionStatus = await ChargingSession.findByPk(sessionId);
            if (!freshSessionStatus || freshSessionStatus.status === 'completed') {
              ws.send(JSON.stringify({
                type: 'complete',
                message: 'Charging session terminated by user/system.',
                data: {
                  soc: freshSessionStatus ? parseFloat(freshSessionStatus.finalSoC) : currentSoC,
                  energy: freshSessionStatus ? parseFloat(freshSessionStatus.energyConsumedKwh) : energyConsumed,
                  cost: freshSessionStatus ? parseFloat(freshSessionStatus.totalCost) : (energyConsumed * chargerRate)
                }
              }));
              clearInterval(simulationInterval);
              return;
            }

            // Increment SoC and energy
            // 60kW charger yields ~1kWh every minute = ~0.033kWh per 2 seconds. Let's speed it up for demonstration (e.g. 0.5 kWh per tick)
            energyConsumed += 0.5;
            // 0.5 kWh represents (0.5 / BatteryCapacity) * 100 in SoC. Let's assume standard 40kWh battery, so 0.5kWh is ~1.25% SoC increment.
            currentSoC = Math.min(100.00, currentSoC + 1.5);
            const currentCost = parseFloat((energyConsumed * chargerRate).toFixed(2));

            // Save increments to database
            freshSessionStatus.finalSoC = currentSoC;
            freshSessionStatus.energyConsumedKwh = energyConsumed;
            freshSessionStatus.totalCost = currentCost;
            await freshSessionStatus.save();

            // Broadcast to WebSocket client
            ws.send(JSON.stringify({
              type: 'telemetry',
              soc: parseFloat(currentSoC.toFixed(2)),
              energy: parseFloat(energyConsumed.toFixed(2)),
              cost: currentCost,
              chargingSpeedKw
            }));

            // Stop automatically when battery hits 100%
            if (currentSoC >= 100.00) {
              console.log(`[WebSocket] Session ${sessionId} reached 100% SoC. Automatic termination.`);
              
              // Trigger stop charging routines in DB
              freshSessionStatus.status = 'completed';
              freshSessionStatus.endTime = new Date();
              await freshSessionStatus.save();

              // Reset charger status
              await Charger.update({ status: 'available' }, { where: { id: freshSessionStatus.chargerId } });

              ws.send(JSON.stringify({
                type: 'complete',
                message: 'Battery charging complete (100%).',
                data: { soc: 100, energy: energyConsumed, cost: currentCost }
              }));

              clearInterval(simulationInterval);
            }
          } catch (err) {
            console.error('Error in websocket simulation tick:', err);
            clearInterval(simulationInterval);
          }
        }, 2000); // every 2 seconds
      }
    } catch (e) {
      ws.send(JSON.stringify({ type: 'error', message: 'Invalid payload sent. Format must be JSON.' }));
    }
  });

  ws.on('close', () => {
    console.log('[WebSocket] Client disconnected');
    if (simulationInterval) clearInterval(simulationInterval);
  });
});

server.listen(PORT, () => {
  console.log(`🔌 Booking & Charging Service listening on port ${PORT} (HTTP + WebSockets)`);
});
