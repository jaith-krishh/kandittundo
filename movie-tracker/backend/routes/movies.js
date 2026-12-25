const express = require('express');
const Movie = require('../models/Movie');
const requireAuth = require('../middleware/auth');
const { str, int, escapeRegex, sendError } = require('../lib/http');
const { getStats } = require('../lib/stats');
const { rankByYear, saveRanking } = require('../lib/ranking');
const { getYearReview, getYearPeople } = require('../lib/yearReview');
const { perUser } = require('../lib/limits');
const router = express.Router();

// All movie routes require auth
router.use(requireAuth);

// Fields a client may set. Everything else (userId, _id, dates added, rank...) is server-controlled.
const CREATE_FIELDS = ['movie_id', 'media_type', 'title', 'original_language', 'poster_url', 'genres',
  'release_year', 'status', 'rating', 'remarks', 'rewatch_value', 'date_watched', 'overview',
  'tmdb_rating', 'season_ratings', 'total_seasons', 'watch_status'];
const UPDATE_FIELDS = ['rating', 'remarks', 'rewatch_value', 'status',
  'date_watched', 'season_ratings', 'watch_status', 'total_seasons'];
const MAX_BULK = 100;
const PAGE_SIZE = 60;
const MAX_PAGE_SIZE = 200;
const MAX_RANKED = 20000;
const SORT_FIELDS = ['rating', 'date_watched', 'date_added', 'tmdb_rating', 'release_year', 'title'];

const bulkLimiter = perUser(200, 'Too many imports, please try again in a few minutes');

function pick(body, fields) {
  const out = {};
  for (const key of fields) {
    if (body && body[key] !== undefined) out[key] = body[key];
  }
  return out;
}

function buildNew(body, userId) {
  const doc = pick(body, CREATE_FIELDS);
  doc.media_type = doc.media_type === 'tv' ? 'tv' : 'movie';
  return { ...doc, userId, cached_at: new Date() };
}

function buildFilter(query, userId) {
  const filter = { userId };
  const exact = { status: 'status', rewatch: 'rewatch_value', mediaType: 'media_type', watchStatus: 'watch_status', language: 'original_language' };
  for (const [param, field] of Object.entries(exact)) {
    if (str(query[param])) filter[field] = query[param];
  }
  const genres = [query.genre].flat().filter(g => typeof g === 'string' && g);
  if (genres.length) filter.genres = { $in: genres };

  const rating = {};
  for (const [param, op] of [['minRating', '$gte'], ['maxRating', '$lte']]) {
    const value = Number(str(query[param]) || NaN);
    if (Number.isFinite(value)) rating[op] = value;
  }
  if (Object.keys(rating).length) filter.rating = rating;

  const q = str(query.q).trim().slice(0, 100);
  if (q) filter.title = new RegExp(escapeRegex(q), 'i');
  return filter;
}

const timeZone = (req) => /^[+-](0\d|1[0-4]):[0-5]\d$/.test(str(req.query.tz)) ? req.query.tz : '+00:00';

// Fixed paths must be defined BEFORE /:id to avoid route conflicts

// GET /api/movies/stats/summary?tz=+05:30
router.get('/stats/summary', async (req, res) => {
  try {
    res.json(await getStats(req.user._id, timeZone(req)));
  } catch (err) {
    sendError(res, err, 'stats');
  }
});

// GET /api/movies/year/2026?tz=+05:30, and .../people for directors, actors and hours
const yearRoute = (load, label) => async (req, res) => {
  if (!/^(19|20)\d\d$/.test(req.params.year)) return res.status(400).json({ error: 'Invalid year' });
  try {
    res.json(await load(req.user._id, Number(req.params.year), timeZone(req)));
  } catch (err) {
    sendError(res, err, label);
  }
};
router.get('/year/:year', yearRoute(getYearReview, 'year review'));
router.get('/year/:year/people', yearRoute(getYearPeople, 'year people'));

// Just enough about every saved title to show "already added" badges
router.get('/index', async (req, res) => {
  try {
    res.json(await Movie.find({ userId: req.user._id }, 'movie_id media_type status watch_status season_ratings original_language').lean());
  } catch (err) {
    sendError(res, err, 'movie index');
  }
});

// Every watched title, trimmed to what the ranking page shows, with its year and place in that year's ranking
router.get('/ranking', async (req, res) => {
  try {
    const movies = await Movie.find({ userId: req.user._id, status: 'watched' },
      'movie_id media_type title poster_url release_year rating rank rank_year date_watched')
      .sort({ rating: -1, date_watched: -1, _id: -1 }).lean();
    res.json(rankByYear(movies, timeZone(req)));
  } catch (err) {
    sendError(res, err, 'get ranking');
  }
});

// Save the user's own order of one year. Body: { year, ids: [...] }, best first; year 0 = titles without a date
router.put('/ranking', async (req, res) => {
  try {
    const { year, ids } = req.body;
    if (!Number.isInteger(year) || !Array.isArray(ids) || ids.length > MAX_RANKED
      || !ids.every(id => typeof id === 'string' && /^[0-9a-f]{24}$/.test(id))
      || new Set(ids).size !== ids.length) {
      return res.status(400).json({ error: 'Could not save your order. Please refresh the page.' });
    }
    res.json({ ranked: await saveRanking(req.user._id, year, ids, timeZone(req)) });
  } catch (err) {
    sendError(res, err, 'save ranking');
  }
});

// One page of the user's list: { movies, total }. Filters, sorting and search all happen here.
// With status=watched, ongoing=first or last adds the shows still being watched. They live on the
// watchlist and have no watched date, so they form a block before or after the rest.
router.get('/', async (req, res) => {
  try {
    const filter = buildFilter(req.query, req.user._id);
    const field = SORT_FIELDS.includes(req.query.sortBy) ? req.query.sortBy : 'date_added';
    const direction = req.query.sortOrder === 'asc' ? 1 : -1;
    const limit = int(req.query.limit, { min: 1, max: MAX_PAGE_SIZE, fallback: PAGE_SIZE });
    const offset = int(req.query.offset, { min: 0, max: 1e6, fallback: 0 });

    const list = (where, skip, count) =>
      // _id breaks ties, otherwise equal ratings could repeat or go missing between pages
      Movie.find(where).sort({ [field]: direction, _id: direction }).skip(skip).limit(count)
        // Titles A-Z whatever their capitals. Only there: the indexes for the other orders don't fit a collation.
        .collation(field === 'title' ? { locale: 'en' } : undefined);

    const blocks = [filter];
    if (filter.status === 'watched' && ['first', 'last'].includes(req.query.ongoing)) {
      const ongoing = { ...filter, status: 'watchlist', watch_status: 'ongoing' };
      if (req.query.ongoing === 'first') blocks.unshift(ongoing); else blocks.push(ongoing);
    }
    const counts = await Promise.all(blocks.map(where => Movie.countDocuments(where)));
    let total = 0;
    const parts = blocks.map((where, i) => {
      const start = total; // where this block begins in the whole list
      total += counts[i];
      const from = Math.max(offset, start);
      const to = Math.min(offset + limit, total);
      return to > from ? list(where, from - start, to - from) : [];
    });
    res.json({ movies: (await Promise.all(parts)).flat(), total });
  } catch (err) {
    sendError(res, err, 'get movies');
  }
});

// Add many movies at once (CSV import). Skips ones already in the list.
router.post('/bulk', bulkLimiter, async (req, res) => {
  try {
    const { movies } = req.body;
    if (!Array.isArray(movies) || movies.length === 0 || movies.length > MAX_BULK) {
      return res.status(400).json({ error: `Send between 1 and ${MAX_BULK} movies` });
    }
    let added = 0, duplicates = 0, failed = 0;
    for (const body of movies) {
      try {
        await Movie.create(buildNew(body, req.user._id));
        added++;
      } catch (err) {
        if (err.code === 11000) duplicates++;
        else failed++;
      }
    }
    res.json({ added, duplicates, failed });
  } catch (err) {
    sendError(res, err, 'bulk add');
  }
});

// Add movie
router.post('/', async (req, res) => {
  try {
    const movie = await Movie.create(buildNew(req.body, req.user._id));
    res.status(201).json(movie);
  } catch (err) {
    // The unique index catches duplicates, including two requests racing each other
    if (err.code === 11000) return res.status(409).json({ error: 'Already in your list' });
    sendError(res, err, 'add movie');
  }
});

// One saved title with everything in it
router.get('/:id', async (req, res) => {
  try {
    const movie = await Movie.findOne({ _id: req.params.id, userId: req.user._id });
    if (!movie) return res.status(404).json({ error: 'Movie not found' });
    res.json(movie);
  } catch (err) {
    sendError(res, err, 'get movie');
  }
});

// Update movie
router.put('/:id', async (req, res) => {
  try {
    const movie = await Movie.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      pick(req.body, UPDATE_FIELDS),
      { returnDocument: 'after', runValidators: true }
    );
    if (!movie) return res.status(404).json({ error: 'Movie not found' });
    res.json(movie);
  } catch (err) {
    sendError(res, err, 'update movie');
  }
});

// Delete movie
router.delete('/:id', async (req, res) => {
  try {
    await Movie.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    res.json({ message: 'Deleted' });
  } catch (err) {
    sendError(res, err, 'delete movie');
  }
});

module.exports = router;
