const { spawn } = require('child_process');
const path = require('path');

const SERVICES = [
  { name: 'Gateway', script: path.join(__dirname, 'gateway', 'gateway.js') },
  { name: 'Auth-Service', script: path.join(__dirname, 'services', 'auth-service', 'index.js') },
  { name: 'Station-Service', script: path.join(__dirname, 'services', 'station-service', 'index.js') },
  { name: 'Booking-Service', script: path.join(__dirname, 'services', 'booking-service', 'index.js') },
  { name: 'Wallet-Service', script: path.join(__dirname, 'services', 'wallet-service', 'index.js') }
];

const children = [];

console.log('⚡ Starting all EV Super App backend services concurrently...');
console.log('------------------------------------------------------------');

SERVICES.forEach(service => {
  // Spawn each service as a separate child node process
  const child = spawn('node', [service.script], {
    env: { ...process.env },
    shell: true
  });

  children.push({ name: service.name, process: child });

  child.stdout.on('data', (data) => {
    const lines = data.toString().trim().split('\n');
    lines.forEach(line => {
      console.log(`[${service.name}] ${line}`);
    });
  });

  child.stderr.on('data', (data) => {
    const lines = data.toString().trim().split('\n');
    lines.forEach(line => {
      console.error(`[${service.name}] [ERROR] ${line}`);
    });
  });

  child.on('close', (code) => {
    console.log(`[${service.name}] Process exited with code ${code}`);
  });
});

// Handle graceful shutdowns (Ctrl+C / Kill command)
const shutdown = () => {
  console.log('\n🛑 Shutting down all EV backend services...');
  children.forEach(child => {
    if (child.process) {
      console.log(`Killing ${child.name} (PID: ${child.process.pid})...`);
      child.process.kill('SIGINT');
    }
  });
  console.log('All services terminated. Goodbye!');
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
