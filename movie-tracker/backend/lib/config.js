// Settings derived from environment variables, shared by the app and its routes
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:5000';

module.exports = {
  FRONTEND_URL,
  BACKEND_URL,
  // No trailing slash or path, so it can be compared with the browser's Origin header
  FRONTEND_ORIGIN: new URL(FRONTEND_URL).origin,
  // Render sets NODE_ENV=production, but an https URL alone is enough to require secure cookies
  SECURE_COOKIES: process.env.NODE_ENV === 'production' || BACKEND_URL.startsWith('https://')
};
