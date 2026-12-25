const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  googleId: { type: String, required: true, unique: true },
  email: { type: String, required: true },
  username: { type: String, unique: true, sparse: true }, // set during profile setup
  displayName: { type: String, default: '', maxlength: 40 },
  avatarUpdatedAt: { type: Date, default: null }, // null = no picture; the image itself is in Avatar
  profileComplete: { type: Boolean, default: false },
  isPrivate: { type: Boolean, default: false },
  country: { type: String, default: 'IN', match: /^[A-Z]{2}$/ }, // for "where to watch"
  createdAt: { type: Date, default: Date.now }
});

// Case-insensitive lookups. Not unique: a few old accounts may differ only by case.
UserSchema.index({ username: 1 }, { name: 'username_ci', collation: { locale: 'en', strength: 2 } });

module.exports = mongoose.model('User', UserSchema);
