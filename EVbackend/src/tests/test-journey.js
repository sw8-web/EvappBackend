const WebSocket = require('ws');
require('dotenv').config();

const GATEWAY_URL = 'http://localhost:3000';
const WS_BOOKING_URL = 'ws://localhost:3003';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const runTest = async () => {
  console.log('\n🚀 Starting EV Super App Backend Integration Test...');
  console.log('==================================================');

  // Test User details
  const randomSuffix = Math.floor(Math.random() * 10000);
  const testEmail = `testuser_${randomSuffix}@example.com`;
  const testPhone = `90000${randomSuffix.toString().padStart(5, '0')}`;
  const password = 'password123';

  let token = '';
  let userId = '';
  let vehicleId = '';
  let stationId = '';
  let chargerId = '';
  let bookingId = '';
  let qrCode = '';
  let sessionId = '';

  // 1. Signup / Register
  console.log(`\n[Step 2] Signup: Registering ${testEmail}...`);
  try {
    const signupRes = await fetch(`${GATEWAY_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Amit Patel',
        email: testEmail,
        phone: testPhone,
        password
      })
    });
    const signupData = await signupRes.json();
    if (!signupRes.ok) throw new Error(JSON.stringify(signupData));
    console.log('✅ Signup Successful:', signupData.message);
  } catch (error) {
    console.error('❌ Signup Failed:', error.message);
    process.exit(1);
  }

  // 2. Login (triggers OTP)
  console.log('\n[Step 2] Login: Triggering OTP send...');
  let mockOtp = '';
  try {
    const loginRes = await fetch(`${GATEWAY_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        loginId: testPhone,
        password
      })
    });
    const loginData = await loginRes.json();
    if (!loginRes.ok) throw new Error(JSON.stringify(loginData));
    console.log('✅ Login Response:', loginData.message);
    
    // Parse dev OTP from notes
    const otpMatch = loginData.devNote.match(/OTP:\s*(\d+)/);
    mockOtp = otpMatch ? otpMatch[1] : '';
    console.log(`   Captured simulated OTP: ${mockOtp}`);
  } catch (error) {
    console.error('❌ Login Failed:', error.message);
    process.exit(1);
  }

  // 3. Verify OTP
  console.log('\n[Step 3] OTP Verification: Verifying code...');
  try {
    const verifyRes = await fetch(`${GATEWAY_URL}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: testPhone,
        otp: mockOtp
      })
    });
    const verifyData = await verifyRes.json();
    if (!verifyRes.ok) throw new Error(JSON.stringify(verifyData));
    token = verifyData.token;
    userId = verifyData.user.id;
    console.log('✅ OTP Verified. JWT Token generated.');
    console.log(`   User ID: ${userId}, Initial Balance: Rs. ${verifyData.user.walletBalance}`);
  } catch (error) {
    console.error('❌ OTP Verification Failed:', error.message);
    process.exit(1);
  }

  const authHeaders = {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  };

  // 4. Check Home Dashboard profile
  console.log('\n[Step 4 & 8] Profile: Fetching profile from gateway...');
  try {
    const profileRes = await fetch(`${GATEWAY_URL}/auth/profile`, { headers: authHeaders });
    const profileData = await profileRes.json();
    console.log('✅ Profile Details:', `Name: ${profileData.name}, Email: ${profileData.email}`);
  } catch (error) {
    console.error('❌ Fetch Profile Failed:', error.message);
  }

  // 5. Add a vehicle
  console.log('\n[Step 5] Vehicles: Registering new vehicle...');
  try {
    const vehicleRes = await fetch(`${GATEWAY_URL}/vehicles`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        name: 'MG ZS EV',
        type: '4W',
        model: 'Exclusive',
        plateNumber: `DL3SG${Math.floor(1000 + Math.random() * 9000)}`,
        batteryCapacityKw: 50.3,
        connectorType: 'CCS2'
      })
    });
    const vehicleData = await vehicleRes.json();
    vehicleId = vehicleData.vehicle.id;
    console.log('✅ Vehicle registered successfully. Vehicle ID:', vehicleId);
  } catch (error) {
    console.error('❌ Add Vehicle Failed:', error.message);
  }

  // 6. Find Nearby Stations
  console.log('\n[Step 9] Find Nearby Stations: Coordinates (28.62, 77.21)...');
  try {
    const stationsRes = await fetch(`${GATEWAY_URL}/stations/nearby?lat=28.62&lng=77.21&radius=15`, { headers: authHeaders });
    const stations = await stationsRes.json();
    console.log(`✅ Stations found within 15km: ${stations.length}`);
    stations.forEach((s, idx) => {
      console.log(`   ${idx + 1}. ${s.name} (${s.distance} km) - rating: ${s.rating}`);
    });
    // Select first station and its first charger
    if (stations.length > 0) {
      stationId = stations[0].id;
      if (stations[0].chargers && stations[0].chargers.length > 0) {
        chargerId = stations[0].chargers[0].id;
        console.log(`👉 Selected Station: ${stations[0].name}, Selected Charger ID: ${chargerId}`);
      }
    }
  } catch (error) {
    console.error('❌ Nearby stations lookup failed:', error.message);
  }

  if (!chargerId) {
    console.error('❌ Aborting test: No charger available to book.');
    process.exit(1);
  }

  // 7. Book Slot
  console.log('\n[Step 11] Book Slot: Reserving charger...');
  const start = new Date(Date.now() + 15 * 60 * 1000); // 15 mins from now
  const end = new Date(start.getTime() + 60 * 60 * 1000); // 1 hour duration
  try {
    const bookRes = await fetch(`${GATEWAY_URL}/bookings/book`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        chargerId,
        startTime: start.toISOString(),
        endTime: end.toISOString()
      })
    });
    const bookData = await bookRes.json();
    if (!bookRes.ok) throw new Error(JSON.stringify(bookData));
    bookingId = bookData.booking.id;
    qrCode = bookData.booking.qrCode;
    console.log('✅ Booking Confirmed!');
    console.log(`   Booking ID: ${bookingId}, QR Payload: ${qrCode}`);
  } catch (error) {
    console.error('❌ Book Slot Failed:', error.message);
    process.exit(1);
  }

  // 8. Scan QR & Start Charging
  console.log('\n[Step 13 & 14] Scan QR: Simulating charger QR scan...');
  try {
    const scanRes = await fetch(`${GATEWAY_URL}/bookings/scan-qr`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ qrCode })
    });
    const scanData = await scanRes.json();
    if (!scanRes.ok) throw new Error(JSON.stringify(scanData));
    sessionId = scanData.session.id;
    console.log('✅ QR Verified. Session started!');
    console.log(`   Session ID: ${sessionId}, Initial SoC: ${scanData.session.initialSoC}%`);
  } catch (error) {
    console.error('❌ Scan QR Failed:', error.message);
    process.exit(1);
  }

  // 9. Live Charging Data simulation via WebSocket
  console.log('\n[Step 15] Live Charging Data: Connecting to WebSocket telemetry...');
  const ws = new WebSocket(WS_BOOKING_URL);

  const wsPromise = new Promise((resolve) => {
    ws.on('open', () => {
      console.log('🔌 WebSocket connection established. Sending subscription...');
      ws.send(JSON.stringify({ type: 'subscribe', sessionId }));
    });

    ws.on('message', (dataString) => {
      const payload = JSON.parse(dataString);
      if (payload.type === 'telemetry') {
        console.log(`   [Live Telemetry] Battery: ${payload.soc}%, Charged: ${payload.energy} kWh, Running Bill: Rs. ${payload.cost}`);
        
        // Let's disconnect once SoC reaches ~25% to simulate user stopping charging manually
        if (payload.soc >= 24) {
          console.log('\n🔋 Simulated charge level satisfactory. Closing socket.');
          ws.close();
          resolve();
        }
      } else if (payload.type === 'status') {
        console.log('   [WS Status]', payload.message);
      } else if (payload.type === 'error') {
        console.error('   [WS Error]', payload.message);
        ws.close();
        resolve();
      }
    });

    ws.on('error', (err) => {
      console.error('❌ WS connection error:', err.message);
      resolve();
    });
  });

  await wsPromise;
  await sleep(1000);

  // 10. Stop Charging
  console.log('\n[Step 16] Stop Charging: Initiating teardown & bill calculations...');
  try {
    const stopRes = await fetch(`${GATEWAY_URL}/bookings/stop`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ sessionId })
    });
    const stopData = await stopRes.json();
    if (!stopRes.ok) throw new Error(JSON.stringify(stopData));
    
    console.log('✅ Charging Stopped & Session Finalized.');
    console.log('--------------------------------------------------');
    console.log('📊 Session Summary:');
    console.log(`   Energy Consumed: ${stopData.session.energyConsumedKwh} kWh`);
    console.log(`   Final SoC: ${stopData.session.finalSoC}%`);
    console.log(`   Total charging cost: Rs. ${stopData.session.totalCost}`);
    console.log('💸 Payment & Deductions:');
    console.log(`   Wallet Payment Status: ${stopData.payment.success ? 'SUCCESS' : 'FAILED'}`);
    console.log(`   Remaining Wallet Balance: Rs. ${stopData.payment.remainingBalance}`);
    console.log('📄 Invoicing:');
    console.log(`   Invoice Number: ${stopData.invoice.invoice.invoiceNumber}`);
    console.log(`   Billing Address: ${stopData.invoice.invoice.billingAddress}`);
    console.log('🎁 Rewards Credited:');
    console.log(`   Loyalty reward points added: +${stopData.rewards.reward.points} Points`);
    console.log(`   Reason: ${stopData.rewards.reward.reason}`);
    console.log('--------------------------------------------------');
  } catch (error) {
    console.error('❌ Stop Charging Failed:', error.message);
    process.exit(1);
  }

  // 11. Final Balance Check
  console.log('\n[Step 21] Session Complete: Fetching final wallet transaction statement...');
  try {
    const walletRes = await fetch(`${GATEWAY_URL}/wallets/balance`, { headers: authHeaders });
    const walletData = await walletRes.json();
    console.log('✅ Wallet Statement:');
    console.log(`   Current Balance: Rs. ${walletData.walletBalance}`);
    console.log('📜 Transactions:');
    walletData.transactions.forEach(t => {
      console.log(`   - [${t.type.toUpperCase()}] ${t.description}: Rs. ${t.amount}`);
    });
  } catch (error) {
    console.error('❌ Wallet query failed:', error.message);
  }

  console.log('\n==================================================');
  console.log('🎉 EV Super App Backend Integration Test Completed successfully!');
  process.exit(0);
};

// Wait 1 second before executing to let ports open
setTimeout(runTest, 1000);
