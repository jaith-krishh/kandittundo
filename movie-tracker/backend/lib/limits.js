const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

const WINDOW_MS = 15 * 60 * 1000;

const limiter = (limit, error, options = {}) => rateLimit({
  windowMs: WINDOW_MS,
  limit,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error },
  ...options
});

// Counted per account, so people sharing an IP address don't use up each other's allowance
const perUser = (limit, error) => limiter(limit, error, {
  keyGenerator: (req) => req.user ? String(req.user._id) : ipKeyGenerator(req.ip)
});

module.exports = { limiter, perUser };
