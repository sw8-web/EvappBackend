const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const helmet = require('helmet');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.GATEWAY_PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'ev_super_app_jwt_secret_key_2026';

// Microservices Ports Mapping
const SERVICES = {
  auth: `http://localhost:${process.env.AUTH_SERVICE_PORT || 3001}`,
  stations: `http://localhost:${process.env.STATION_SERVICE_PORT || 3002}`,
  vehicles: `http://localhost:${process.env.STATION_SERVICE_PORT || 3002}`, // vehicles in station service
  bookings: `http://localhost:${process.env.BOOKING_SERVICE_PORT || 3003}`,
  wallets: `http://localhost:${process.env.WALLET_SERVICE_PORT || 3004}`,
  invoices: `http://localhost:${process.env.WALLET_SERVICE_PORT || 3004}`,  // invoices via wallet service
  admin: `http://localhost:${process.env.WALLET_SERVICE_PORT || 3004}`      // admin dashboard via wallet service
};

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: { error: 'Too many requests from this IP, please try again later.' }
});

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        "script-src": ["'self'", "'unsafe-inline'", "https://unpkg.com"],
        "style-src": ["'self'", "'unsafe-inline'", "https://unpkg.com"],
        "img-src": ["'self'", "data:", "https://unpkg.com"],
      },
    },
  })
);
app.use(cors());
app.use(morgan('dev'));
app.use(express.json()); // Gateway parses JSON for logging/forwarding

// Public Paths that bypass JWT verification
const PUBLIC_PATHS = [
  { path: '/auth/login', method: 'POST' },
  { path: '/auth/register', method: 'POST' },
  { path: '/auth/verify-otp', method: 'POST' },
  { path: '/auth/health', method: 'GET' },
  { path: '/stations', method: 'GET' },
  { path: '/stations/nearby', method: 'GET' },
  { path: '/api-docs', method: 'GET' },
  { path: '/swagger.json', method: 'GET' },
  { path: '/', method: 'GET' }
];

// Helper to check if a route is public
const isPublicPath = (url, method) => {
  // Strip query params for matching
  const cleanUrl = url.split('?')[0];
  return PUBLIC_PATHS.some(route => {
    if (route.method !== method) return false;
    // Exact match or matches start (for path params)
    return cleanUrl === route.path || (route.path !== '/' && route.path.endsWith('/') && cleanUrl.startsWith(route.path));
  });
};

// JWT Authentication Middleware for Gateway
const authenticateGateway = (req, res, next) => {
  if (isPublicPath(req.url, req.method)) {
    return next();
  }

  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer <TOKEN>

  if (!token) {
    return res.status(401).json({ error: 'Access token required. Please log in.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    // Inject user info into headers to pass downstream to services
    req.headers['x-user-id'] = decoded.id.toString();
    req.headers['x-user-role'] = decoded.role;
    next();
  } catch (err) {
    return res.status(403).json({ error: 'Invalid or expired access token.' });
  }
};

app.use(authenticateGateway);

// Central proxy routing logic
const proxyRequest = async (req, res) => {
  // Extract path to identify target service: e.g. /auth/profile -> auth, /stations/nearby -> stations
  const pathParts = req.url.split('/').filter(Boolean);
  const serviceKey = pathParts[0];

  if (!serviceKey || !SERVICES[serviceKey]) {
    return res.status(404).json({ error: 'Service or route not found' });
  }

  const targetUrl = `${SERVICES[serviceKey]}${req.url}`;
  console.log(`[Gateway] Routing ${req.method} ${req.url} -> ${targetUrl}`);

  try {
    const fetchOptions = {
      method: req.method,
      headers: {
        'content-type': 'application/json',
        // Forward Authorization & custom Gateway identity headers
        'authorization': req.headers['authorization'] || '',
        'x-user-id': req.headers['x-user-id'] || '',
        'x-user-role': req.headers['x-user-role'] || ''
      }
    };

    if (req.method !== 'GET' && req.method !== 'HEAD' && req.body) {
      fetchOptions.body = JSON.stringify(req.body);
    }

    const response = await fetch(targetUrl, fetchOptions);
    const data = await response.json().catch(() => ({}));
    
    return res.status(response.status).json(data);
  } catch (error) {
    console.error(`[Gateway Error] Failed to connect to ${targetUrl}:`, error.message);
    return res.status(502).json({ error: 'Service currently unavailable. Bad Gateway.' });
  }
};

// Serve OpenAPI Spec json
app.get('/swagger.json', (req, res) => {
  res.sendFile(path.join(__dirname, 'swagger.json'));
});

// Render Web Portal Page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'portal.html'));
});

// Render Swagger UI Page
app.get('/api-docs', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>EV Super App API Docs</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css">
  <style>
    body { margin: 0; background: #fafafa; }
    .swagger-ui .topbar { display: none; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-standalone-preset.js"></script>
  <script>
    window.onload = () => {
      window.ui = SwaggerUIBundle({
        url: '/swagger.json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        presets: [
          SwaggerUIBundle.presets.apis,
          SwaggerUIStandalonePreset
        ],
        layout: "BaseLayout"
      });
    };
  </script>
</body>
</html>`);
});

// Route all requests through the proxy
app.use(proxyRequest);

app.listen(PORT, () => {
  console.log(`==================================================`);
  console.log(`🔌 EV Super App API Gateway running on port ${PORT}`);
  console.log(`==================================================`);
});
