const express = require('express');
const dns = require('dns');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

// Windows c-ares DNS fallback when Node only sees loopback DNS (fixes mongodb+srv SRV lookup)
if (dns.getServers().every((server) => server === '127.0.0.1' || server === '::1')) {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
}

const authRoutes = require('./routes/auth');
const hotelRoutes = require('./routes/hotels');
const bookingRoutes = require('./routes/bookings');
const adminRoutes = require('./routes/admin');
const webhookRoutes = require('./routes/webhook');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Basic security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const allowedOrigins = [
  process.env.CLIENT_URL,
  process.env.URL,
  process.env.DEPLOY_PRIME_URL,
  'http://localhost:5173',
  'http://localhost:5174',
]
  .filter(Boolean)
  .map((origin) => origin.trim().replace(/\/+$/, ''));

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true
}));

// Simple in-memory rate limiter for auth endpoints
const authHits = new Map();
function authRateLimit(req, res, next) {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxAttempts = 30;
  const record = authHits.get(key);
  if (!record || now > record.resetAt) {
    authHits.set(key, { count: 1, resetAt: now + windowMs });
    return next();
  }
  record.count += 1;
  if (record.count > maxAttempts) {
    return res.status(429).json({ message: 'Too many requests, please try again later.' });
  }
  return next();
}

// Raw body for Clerk webhooks
app.use('/api/webhooks', express.raw({ type: 'application/json', limit: '100kb' }));

app.use(express.json({ limit: '100kb' }));

// Cached MongoDB connection for both persistent server and serverless functions
let connectionPromise = null;
async function connectDB() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!connectionPromise) {
    const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.NETLIFY);
    const uri = process.env.MONGODB_URI || (!isProd ? 'mongodb://localhost:27017/hotel_booking' : '');
    if (!uri) {
      throw new Error('MONGODB_URI environment variable is not configured');
    }
    connectionPromise = mongoose.connect(uri)
      .then((conn) => {
        console.log('✅ MongoDB Connected');
        return conn;
      })
      .catch((err) => {
        connectionPromise = null;
        console.error('MongoDB Error:', err);
        throw err;
      });
  }
  return connectionPromise;
}

if (require.main === module) {
  connectDB().catch(() => {});
}

// Ensure DB is connected before handling API requests (skips /api/health)
app.use('/api', async (req, res, next) => {
  if (req.path === '/health') return next();
  try {
    await connectDB();
    next();
  } catch (err) {
    res.status(503).json({ message: 'Database unavailable' });
  }
});

// Routes
app.use('/api/auth/login', authRateLimit);
app.use('/api/auth/register', authRateLimit);
app.use('/api/auth', authRoutes);
app.use('/api/hotels', hotelRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/webhooks', webhookRoutes);

// Health check
app.get('/api/health', (_req, res) => res.json({ status: 'OK', message: 'Hotel Booking API Running' }));

app.get('/', (_req, res) => {
  res.send({
    activeStatus: true,
    error: false,
  });
});

if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
}

module.exports = app;
