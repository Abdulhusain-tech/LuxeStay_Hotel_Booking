const jwt = require('jsonwebtoken');
const User = require('../models/User');

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not configured');
  }
  return secret;
}

// Middleware for JWT auth
const protect = async (req, res, next) => {
  let token;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) return res.status(401).json({ message: 'Not authorized, no token' });

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    req.user = await User.findById(decoded.id).select('-password');
    if (!req.user) return res.status(401).json({ message: 'User not found' });
    next();
  } catch (err) {
    if (err.message.includes('JWT_SECRET')) {
      return res.status(500).json({ message: 'Server authentication misconfigured' });
    }
    res.status(401).json({ message: 'Not authorized, token failed' });
  }
};

// Clerk auth requires verified Clerk SDK/JWKS validation (never accept unverified jwt.decode)
const clerkProtect = async (_req, res) => {
  return res.status(501).json({
    message: 'Clerk token verification is disabled until verified Clerk SDK/JWKS is configured'
  });
};

// Primary auth middleware (verified signed JWTs only)
const flexAuth = protect;

const adminOnly = (req, res, next) => {
  if (req.user && req.user.role === 'admin') return next();
  res.status(403).json({ message: 'Admin access required' });
};

module.exports = { protect, clerkProtect, flexAuth, adminOnly, getJwtSecret };
