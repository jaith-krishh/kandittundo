const mongoose = require('mongoose');

// Kept apart from User so loading a user never drags the image along
const AvatarSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  contentType: { type: String, required: true, enum: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] },
  data: { type: Buffer, required: true }
});

module.exports = mongoose.model('Avatar', AvatarSchema);
