const path = require('path');
const express = require('express');
const cors = require('cors');
const session = require('express-session');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const helmet = require('helmet');
const User = require('./models/User');
const { BACKEND_URL, FRONTEND_ORIGIN, SECURE_COOKIES } = require('./lib/config');
const { limiter } = require('./lib/limits');
const { logError } = require('./lib/http');
const { redirectWww, sameOriginWrites, cleanBody } = require('./middleware/security');

passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: BACKEND_URL + '/api/auth/google/callback',
  // Ties the callback to the browser that started the login (prevents login CSRF).
  // Must be set here: passport.authenticate() silently ignores it.
  state: true
}, async (accessToken, refreshToken, profile, done) => {
  try {
    let user = await User.findOne({ googleId: profile.id });
    if (!user) {
      user = await User.create({
        googleId: profile.id,
        email: profile.emails[0].value,
        displayName: (profile.displayName || '').slice(0, 40)
      });
    }
    return done(null, user);
  } catch (err) {
    return done(err);
  }
}));

passport.serializeUser((user, done) => done(null, user._id));
passport.deserializeUser(async (id, done) => {
  try {
    done(null, await User.findById(id));
  } catch (err) {
    done(err);
  }
});

function createApp({ sessionStore }) {
  const app = express();
  app.set('trust proxy', 1);

  app.use(redirectWww);
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", 'https://image.tmdb.org', 'data:'],
        connectSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        frameSrc: ["'none'"],
        frameAncestors: ["'none'"]
      }
    },
    hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
  }));
  app.use((req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    next();
  });
  app.use(cors({ origin: FRONTEND_ORIGIN, credentials: true }));

  // Health check endpoint (Used by UptimeRobot/cron-job.org to keep Render instance awake)
  app.get('/api/health', (req, res) => res.status(200).send('OK'));

  // General API rate limiter (stricter ones live next to the routes that need them).
  // Runs before anything that costs work, such as parsing the body or loading the session.
  app.use('/api', limiter(1000, 'Too many requests, please slow down and try again in a few minutes'));
  app.use('/api', sameOriginWrites);
  app.use(express.json({ limit: '1mb' }));
  app.use(cleanBody);

  // Only the API needs to know who is signed in; static files skip the session lookup
  app.use('/api', session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: sessionStore,
    cookie: {
      maxAge: 1000 * 60 * 60 * 24 * 30,
      httpOnly: true,
      secure: SECURE_COOKIES,
      sameSite: 'lax'
    }
  }));
  app.use('/api', passport.session());

  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/movies', require('./routes/movies'));
  app.use('/api/tmdb', require('./routes/tmdb'));
  app.use('/api/home', require('./routes/home'));
  app.use('/api/lists', require('./routes/lists'));
  app.use('/api/import', require('./routes/import'));
  app.use('/api/random', require('./routes/random'));
  app.use('/api/public', require('./routes/public'));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  const frontendDist = path.join(__dirname, '../frontend/dist');
  app.use(express.static(frontendDist));
  app.get('/{*path}', (req, res) => res.sendFile(path.join(frontendDist, 'index.html')));

  // Catch-all error handler: say what the client did wrong, never what broke on our side
  // eslint-disable-next-line no-unused-vars -- Express recognises error handlers by their 4 arguments
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed JSON payload' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large' });
    if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ error: 'Bad request' });
    logError('Unhandled error', err);
    res.status(500).json({ error: 'Internal Server Error' });
  });

  return app;
}

module.exports = { createApp };
