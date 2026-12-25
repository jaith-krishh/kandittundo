const express = require('express');
const passport = require('passport');
const User = require('../models/User');
const Movie = require('../models/Movie');
const Avatar = require('../models/Avatar');
const Hidden = require('../models/Hidden');
const List = require('../models/List');
const requireAuth = require('../middleware/auth');
const { sendError } = require('../lib/http');
const { FRONTEND_URL } = require('../lib/config');
const { USERNAME_RE, findByUsername, ownProfile } = require('../lib/users');
const { validAvatar, saveAvatar } = require('../lib/avatars');
const { limiter } = require('../lib/limits');
const router = express.Router();

const MAX_DISPLAY_NAME = 40;
const BAD_AVATAR = 'Profile picture must be a PNG, JPEG, WebP or GIF image under 150 KB';

// Only the login kick-off is limited; the OAuth callback is not counted against it
const loginLimiter = limiter(10, 'Too many login attempts, please try again after 15 minutes');

const cleanDisplayName = (v) => typeof v === 'string' ? v.trim() : '';
const validDisplayName = (v) => v.length > 0 && v.length <= MAX_DISPLAY_NAME;

// GET /api/auth/google — kick off OAuth
router.get('/google', loginLimiter, passport.authenticate('google', { scope: ['profile', 'email'] }));

// GET /api/auth/google/callback
router.get('/google/callback',
  passport.authenticate('google', { failureRedirect: `${FRONTEND_URL}/` }),
  // Passport has already issued a fresh session id here, which prevents session fixation
  (req, res) => res.redirect(req.user.profileComplete ? FRONTEND_URL : `${FRONTEND_URL}/?setup=1`)
);

// GET /api/auth/me — returns current user (or 401)
router.get('/me', requireAuth, (req, res) => res.json(ownProfile(req.user)));

// POST /api/auth/setup — complete profile after first login
router.post('/setup', requireAuth, async (req, res) => {
  const { username, avatar = null } = req.body;
  const displayName = cleanDisplayName(req.body.displayName);

  if (typeof username !== 'string' || !username || !displayName) {
    return res.status(400).json({ error: 'Username and display name are required' });
  }
  if (!USERNAME_RE.test(username)) {
    return res.status(400).json({ error: 'Username must be 3-20 chars, letters/numbers/underscore only' });
  }
  if (!validDisplayName(displayName)) {
    return res.status(400).json({ error: `Display name must be at most ${MAX_DISPLAY_NAME} characters` });
  }
  if (!validAvatar(avatar)) {
    return res.status(400).json({ error: BAD_AVATAR });
  }

  try {
    if (await findByUsername(username, req.user._id)) {
      return res.status(409).json({ error: 'Username already taken' });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { username, displayName, profileComplete: true, ...await saveAvatar(req.user._id, avatar) },
      { returnDocument: 'after', runValidators: true }
    );
    res.json(ownProfile(user));
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'Username already taken' });
    sendError(res, err, 'setup');
  }
});

// POST /api/auth/profile — update profile (display name / avatar / privacy / country)
router.post('/profile', requireAuth, async (req, res) => {
  const update = {};

  if (req.body.displayName !== undefined) {
    const displayName = cleanDisplayName(req.body.displayName);
    if (!validDisplayName(displayName)) {
      return res.status(400).json({ error: `Display name must be 1-${MAX_DISPLAY_NAME} characters` });
    }
    update.displayName = displayName;
  }
  if (req.body.avatar !== undefined && !validAvatar(req.body.avatar)) {
    return res.status(400).json({ error: BAD_AVATAR });
  }
  if (req.body.isPrivate !== undefined) {
    if (typeof req.body.isPrivate !== 'boolean') return res.status(400).json({ error: 'isPrivate must be true or false' });
    update.isPrivate = req.body.isPrivate;
  }
  if (req.body.country !== undefined) {
    if (typeof req.body.country !== 'string' || !/^[A-Z]{2}$/.test(req.body.country)) {
      return res.status(400).json({ error: 'Unknown country' });
    }
    update.country = req.body.country;
  }

  try {
    if (req.body.avatar !== undefined) Object.assign(update, await saveAvatar(req.user._id, req.body.avatar));
    const user = await User.findByIdAndUpdate(req.user._id, update, { returnDocument: 'after', runValidators: true });
    res.json(ownProfile(user));
  } catch (err) {
    sendError(res, err, 'profile update');
  }
});

// Ends the session on the server and removes the cookie
const endSession = (req, res, message) => req.session.destroy((err) => {
  if (err) return sendError(res, err, 'end session');
  res.clearCookie('connect.sid');
  res.json({ message });
});

// POST /api/auth/logout
router.post('/logout', (req, res) => endSession(req, res, 'Logged out'));

// DELETE /api/auth/account - delete user account and all data
router.delete('/account', requireAuth, async (req, res) => {
  try {
    await Movie.deleteMany({ userId: req.user._id });
    await Avatar.deleteOne({ userId: req.user._id });
    await Hidden.deleteMany({ userId: req.user._id });
    await List.deleteMany({ userId: req.user._id });
    await User.findByIdAndDelete(req.user._id);
    endSession(req, res, 'Account deleted successfully');
  } catch (err) {
    sendError(res, err, 'account delete');
  }
});

// Check username availability (part of profile setup, so only for signed-in users)
router.get('/check-username/:username', requireAuth, async (req, res) => {
  const { username } = req.params;
  if (!USERNAME_RE.test(username)) {
    return res.json({ available: false, error: 'Invalid format' });
  }
  try {
    const existing = await findByUsername(username, req.user._id);
    res.json({ available: !existing });
  } catch (err) {
    sendError(res, err, 'check username');
  }
});

module.exports = router;
