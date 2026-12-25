const { FRONTEND_ORIGIN } = require('../lib/config');

const SITE_HOST = new URL(FRONTEND_ORIGIN).host;

// SEO: send www to non-www to prevent duplicate content.
// Only for our own host: the Host header is chosen by the client, so never redirect to whatever it says.
function redirectWww(req, res, next) {
  if (req.headers.host === `www.${SITE_HOST}`) return res.redirect(301, FRONTEND_ORIGIN + req.originalUrl);
  next();
}

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

// CSRF protection on top of the SameSite cookie: browsers always send Origin with a cross-site write,
// so refuse any that doesn't come from this app
function sameOriginWrites(req, res, next) {
  const origin = req.get('origin');
  if (SAFE_METHODS.includes(req.method) || !origin || origin === FRONTEND_ORIGIN
    || (URL.canParse(origin) && new URL(origin).host === req.get('host'))) {
    return next();
  }
  res.status(403).json({ error: 'Request blocked: it came from another website' });
}

// NoSQL injection: drop keys MongoDB could read as operators ($gt) or paths (a.b), at any depth.
// Query strings need no cleaning: they are only read through str(), which ignores nested values.
function stripOperators(value) {
  if (Array.isArray(value)) return value.map(stripOperators);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value)
    .filter(([key]) => !key.startsWith('$') && !key.includes('.') && key !== '__proto__')
    .map(([key, v]) => [key, stripOperators(v)]));
}

function cleanBody(req, res, next) {
  const body = req.body;
  req.body = body && typeof body === 'object' && !Array.isArray(body) ? stripOperators(body) : {};
  next();
}

module.exports = { redirectWww, sameOriginWrites, cleanBody, stripOperators };
