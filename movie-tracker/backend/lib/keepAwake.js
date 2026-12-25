const axios = require('axios');

const EVERY_MS = 10 * 60 * 1000;

// Render's free plan puts a service to sleep after 15 minutes without a visit, so the app visits
// itself through its public address. Render sets RENDER_EXTERNAL_URL; elsewhere this does nothing.
// It can't wake a service that is already asleep: an outside pinger on /api/health covers that.
// Turn off with KEEP_AWAKE=off, e.g. when several services share the 750 free hours a month.
function keepAwake() {
  const url = process.env.RENDER_EXTERNAL_URL;
  if (!url || process.env.KEEP_AWAKE === 'off') return null;
  const ping = () => axios.get(`${url}/api/health`, { timeout: 30000 })
    .catch(err => console.error('Keep-awake ping failed:', err.message));
  console.log('Keep-awake pings are on');
  return setInterval(ping, EVERY_MS);
}

module.exports = { keepAwake };
