const mongoose = require('mongoose');

// IMDb scores already looked up, shared by all users, so the daily OMDb allowance is spent once per title
const RatingSchema = new mongoose.Schema({
  media_type: { type: String, enum: ['movie', 'tv'], required: true },
  movie_id: { type: Number, required: true }, // TMDB id, like everywhere else
  rating: { type: Number, default: null }, // null = IMDb has no score yet
  checkedAt: { type: Date, required: true }
});
RatingSchema.index({ media_type: 1, movie_id: 1 }, { unique: true });

module.exports = mongoose.model('Rating', RatingSchema);
