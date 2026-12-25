const User = require('../models/User');

const USERNAME_RE = /^[a-zA-Z0-9_]{3,20}$/;

// Usernames are unique regardless of case ("Alice" and "alice" are the same user).
// The collation matches the username_ci index, so this never scans the whole collection.
const findByUsername = (username, excludeId) => User.findOne({
  username,
  ...(excludeId && { _id: { $ne: excludeId } })
}).collation({ locale: 'en', strength: 2 });

// Path below the API root. The version changes with every upload, so browsers can cache the image.
const avatarPath = (user) => user.avatarUpdatedAt
  ? `/public/avatar/${user.username}?v=${user.avatarUpdatedAt.getTime()}`
  : null;

// What the signed-in user sees about themselves
const ownProfile = (user) => ({
  _id: user._id,
  username: user.username,
  displayName: user.displayName,
  avatar: avatarPath(user),
  profileComplete: user.profileComplete,
  email: user.email,
  isPrivate: user.isPrivate,
  country: user.country
});

module.exports = { USERNAME_RE, findByUsername, avatarPath, ownProfile };
