const mongoose = require('mongoose');

// Titles a user marked as "Not interested": never suggested to them again
const HiddenSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  media_type: { type: String, enum: ['movie', 'tv'], required: true },
  movie_id: { type: Number, required: true, min: 1 }
});
HiddenSchema.index({ userId: 1, media_type: 1, movie_id: 1 }, { unique: true });

module.exports = mongoose.model('Hidden', HiddenSchema);
