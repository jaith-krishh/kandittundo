const express = require('express');
const User = require('../models/User');
const Movie = require('../models/Movie');
const Avatar = require('../models/Avatar');
const List = require('../models/List');
const { sendError } = require('../lib/http');
const { USERNAME_RE, findByUsername, avatarPath } = require('../lib/users');
const { limiter } = require('../lib/limits');
const { withImdbRatings } = require('../lib/imdb');

const router = express.Router();

// Anyone can call this, so make guessing through usernames slow
const profileLimiter = limiter(200, 'Too many profile lookups, please try again in a few minutes');

// Exact match first so older accounts that differ only by case still resolve predictably
async function findPublicUser(username) {
  if (!USERNAME_RE.test(username)) return null;
  return await User.findOne({ username }) || findByUsername(username);
}

// GET /api/public/user/:username
router.get('/user/:username', profileLimiter, async (req, res) => {
  try {
    const user = await findPublicUser(req.params.username);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Private profiles reveal nothing beyond the username the visitor already typed
    if (user.isPrivate) {
      return res.json({ profile: { username: user.username }, isPrivate: true });
    }

    // Top rated movies
    const topMovies = await Movie.find({ userId: user._id, status: 'watched', rating: { $ne: null } })
      .sort({ rating: -1, date_watched: -1 })
      .limit(10)
      .select('title poster_url rating movie_id media_type release_year');

    // Top genre
    const genreStats = await Movie.aggregate([
      { $match: { userId: user._id, status: 'watched' } },
      { $unwind: '$genres' },
      { $group: { _id: '$genres', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 1 }
    ]);
    const topGenre = genreStats.length > 0 ? genreStats[0]._id : null;

    // Stats
    const totalWatched = await Movie.countDocuments({ userId: user._id, status: 'watched' });

    res.json({
      profile: {
        displayName: user.displayName,
        username: user.username,
        avatar: avatarPath(user),
        joinedAt: user.createdAt
      },
      stats: {
        totalWatched,
        topGenre
      },
      topMovies
    });
  } catch (err) {
    sendError(res, err, 'public profile');
  }
});

// GET /api/public/list/:shareId — a list its owner chose to share
router.get('/list/:shareId', profileLimiter, async (req, res) => {
  try {
    const list = await List.findOne({ shareId: req.params.shareId, isPublic: true }).lean();
    const owner = list && await User.findById(list.userId);
    if (!owner) return res.status(404).json({ error: 'List not found' });
    res.json({
      name: list.name,
      description: list.description,
      // Sharing a list doesn't open up a private profile
      by: owner.isPrivate ? null : { username: owner.username, displayName: owner.displayName },
      items: await withImdbRatings(list.items)
    });
  } catch (err) {
    sendError(res, err, 'public list');
  }
});

// GET /api/public/avatar/:username — the picture itself. Private profiles only show it to their owner.
router.get('/avatar/:username', async (req, res) => {
  try {
    const user = await findPublicUser(req.params.username);
    const visible = user && (!user.isPrivate || req.user?._id.equals(user._id));
    const avatar = visible && await Avatar.findOne({ userId: user._id });
    if (!avatar) return res.status(404).json({ error: 'No picture' });
    res.set({
      'Content-Type': avatar.contentType,
      'Cache-Control': 'private, max-age=604800', // the URL changes when the picture does
      'Cross-Origin-Resource-Policy': 'same-site' // the dev frontend runs on another port
    });
    res.send(avatar.data);
  } catch (err) {
    sendError(res, err, 'avatar');
  }
});

module.exports = router;
