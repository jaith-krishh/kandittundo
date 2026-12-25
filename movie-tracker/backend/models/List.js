const crypto = require('crypto');
const mongoose = require('mongoose');

// A title in a list, with what is needed to show it and to save it later. It doesn't have to be saved.
const ItemSchema = new mongoose.Schema({
  media_type: { type: String, enum: ['movie', 'tv'], required: true },
  movie_id: { type: Number, required: true, min: 1 },
  title: { type: String, required: true, maxlength: 300 },
  poster_url: { type: String, match: /^https:\/\/image\.tmdb\.org\// },
  release_year: { type: String, maxlength: 10 },
  original_language: { type: String, maxlength: 10 },
  genres: { type: [{ type: String, maxlength: 50 }], validate: v => v.length <= 20 },
  tmdb_rating: { type: Number, default: null }
}, { _id: false });

const ListSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  description: { type: String, default: '', trim: true, maxlength: 500 },
  isPublic: { type: Boolean, default: false },
  // Part of the public link, so it can't be guessed
  shareId: { type: String, unique: true, default: () => crypto.randomBytes(9).toString('base64url') },
  items: [ItemSchema] // newest first
}, { timestamps: true });

module.exports = mongoose.model('List', ListSchema);
