require('dotenv').config({ quiet: true });

// Fail fast with a clear message instead of crashing later on the first request
const REQUIRED_ENV = ['MONGO_URI', 'SESSION_SECRET', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'TMDB_API_KEY'];
const missingEnv = REQUIRED_ENV.filter(k => !process.env[k]);
if (missingEnv.length) {
  console.error('Missing required environment variables: ' + missingEnv.join(', '));
  process.exit(1);
}
if (process.env.SESSION_SECRET.length < 32) {
  console.warn('SESSION_SECRET is short, which makes login cookies easier to forge. Use a random value of 32+ characters.');
}

const mongoose = require('mongoose');
const { MongoStore } = require('connect-mongo');
const { createApp } = require('./app');
const { initGenreCache } = require('./lib/genreCache');
const { runMigrations } = require('./lib/migrations');
const { logError } = require('./lib/http');
const { keepAwake } = require('./lib/keepAwake');

// Last-resort safety net: log a stray async error instead of taking the whole server down
process.on('unhandledRejection', (err) => logError('Unhandled promise rejection', err));

// Independent of MongoDB: searches need genre names even if the DB is slow to connect
initGenreCache();

mongoose.connect(process.env.MONGO_URI)
  .then(async () => {
    console.log('MongoDB connected');
    try {
      await runMigrations();
    } catch (err) {
      logError('Startup migration failed', err);
    }
  })
  .catch(err => logError('MongoDB error', err));

const app = createApp({ sessionStore: MongoStore.create({ mongoUrl: process.env.MONGO_URI }) });
const PORT = process.env.PORT || 5000;
app.listen(PORT, (err) => {
  if (err) throw err;
  console.log('Server running on port ' + PORT);
  keepAwake();
});
