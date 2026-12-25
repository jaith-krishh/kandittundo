// Helpers shared by route handlers

// Query params can arrive as arrays or objects (?q[a]=1); only accept plain strings
const str = (v) => (typeof v === 'string' ? v : '');

// Whole number from a query string, kept inside [min, max]
function int(v, { min, max, fallback }) {
  const n = /^\d{1,9}$/.test(str(v)) ? Number(v) : fallback;
  return Math.min(Math.max(n, min), max);
}

// User text is matched literally, never as a pattern
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Only the stack: axios errors also carry the request, including the TMDB API key
const logError = (label, err) => console.error(`${label}:`, err?.stack || err);

// Bad input (wrong types, failed schema validation, malformed ids) is the client's fault → 400
function sendError(res, err, label) {
  if (err && (err.name === 'ValidationError' || err.name === 'CastError')) {
    return res.status(400).json({ error: 'Invalid data' });
  }
  logError(`${label} error`, err);
  res.status(500).json({ error: 'Internal server error' });
}

module.exports = { str, int, escapeRegex, logError, sendError };
