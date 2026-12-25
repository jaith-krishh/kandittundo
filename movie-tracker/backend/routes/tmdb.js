const express = require('express');
const requireAuth = require('../middleware/auth');
const { createCache } = require('../lib/cache');
const { str } = require('../lib/http');
const { toEntry } = require('../lib/tmdb');
const { getTitle } = require('../lib/titles');
const { getImdbRating, withImdbRatings } = require('../lib/imdb');
const { searchPeople, getPerson } = require('../lib/people');
const { tmdbGet } = require('../lib/tmdbClient');
const { perUser } = require('../lib/limits');

const router = express.Router();
// Only signed-in users can spend the app's TMDB quota
router.use(requireAuth);
router.use(perUser(600, 'Too many searches, please try again in a few minutes'));

const DAY = 24 * 60 * 60 * 1000;
// Separate caches so one endpoint's keys can never collide with another's
const searchCache = createCache({ ttlMs: DAY, maxEntries: 2000 });
const trailerCache = createCache({ ttlMs: 7 * DAY, maxEntries: 5000 });
const providersCache = createCache({ ttlMs: DAY, maxEntries: 5000 });

// :type/:id params are put into the TMDB URL, so only allow known values
router.param('type', (req, res, next, type) => {
  if (type !== 'movie' && type !== 'tv') return res.status(400).json({ error: 'Invalid type' });
  next();
});
router.param('id', (req, res, next, id) => {
  if (!/^\d{1,10}$/.test(id)) return res.status(400).json({ error: 'Invalid id' });
  next();
});

// GET /api/tmdb/details/:type/:id — overview, rating, season count, directors and cast
router.get('/details/:type/:id', async (req, res) => {
  try {
    const { type, id } = req.params;
    const { overview, tmdb_rating, total_seasons, directors, cast } = await getTitle(type, id);
    // Left out of the answer when unknown; null means IMDb has no score yet
    const imdb_rating = await getImdbRating(type, id).catch(() => undefined);
    res.json({ overview, tmdb_rating, imdb_rating, total_seasons, directors, cast });
  } catch {
    res.status(500).json({ error: 'Failed to fetch details' });
  }
});

// GET /api/tmdb/people?q=name&role=director|actor
router.get('/people', async (req, res) => {
  const q = str(req.query.q).trim().slice(0, 100);
  if (!q) return res.json([]);
  try {
    res.json(await searchPeople(q, req.query.role === 'actor' ? 'actor' : 'director'));
  } catch (err) {
    console.error('People search error:', err.message);
    res.status(500).json({ error: 'Search failed. Please try again.' });
  }
});

// GET /api/tmdb/person/:id — a person and all their films
router.get('/person/:id', async (req, res) => {
  try {
    const person = await getPerson(req.params.id);
    const [directed, acted] = await Promise.all([withImdbRatings(person.directed), withImdbRatings(person.acted)]);
    res.json({ ...person, directed, acted });
  } catch (err) {
    if (err.response?.status === 404) return res.status(404).json({ error: 'Person not found' });
    console.error('Person error:', err.message);
    res.status(500).json({ error: 'Failed to fetch this person' });
  }
});

// One or two letters match thousands of titles, and TMDB's combined search buries films really
// called "M" or "Pi" under them. Look further for those, and put exact titles first.
const SHORT_QUERY = 2;
async function searchShort(q, params) {
  const lists = await Promise.all([['movie', 1], ['movie', 2], ['tv', 1]].map(async ([type, page]) => {
    const data = await tmdbGet(`/search/${type}`, { ...params, page });
    return data.results.map(m => ({ ...m, media_type: type }));
  }));
  const wanted = q.toLowerCase();
  const isExact = (m) => [m.title, m.name, m.original_title, m.original_name].some(t => t?.toLowerCase() === wanted);
  // Pages can overlap when TMDB's order shifts between two requests
  const unique = [...new Map(lists.flat().map(m => [`${m.media_type}:${m.id}`, m])).values()];
  return unique.sort((a, b) => isExact(b) - isExact(a) || (b.popularity || 0) - (a.popularity || 0));
}

// GET /api/tmdb/search?q=query&lang=ko
router.get('/search', async (req, res) => {
  const q = str(req.query.q).trim().slice(0, 100);
  const langParam = str(req.query.lang).trim();
  const lang = /^[a-z]{2}$/.test(langParam) ? langParam : '';
  if (!q) return res.json([]);

  const cacheKey = `${lang}::${q.toLowerCase()}`;
  const cached = searchCache.get(cacheKey);
  if (cached) return res.json(cached);

  try {
    const params = { query: q, page: 1 };
    if (lang) params.with_original_language = lang;

    const short = q.length <= SHORT_QUERY;
    const found = short ? await searchShort(q, params) : (await tmdbGet('/search/multi', params)).results;

    const results = found
      .filter(m => m.media_type === 'movie' || m.media_type === 'tv')
      // If language filter set, enforce it (TMDB multi-search doesn't always respect with_original_language)
      .filter(m => !lang || m.original_language === lang)
      .slice(0, short ? 20 : 10)
      .map(m => toEntry(m, m.media_type));

    searchCache.set(cacheKey, results);
    res.json(results);
  } catch (err) {
    console.error('Search error:', err.message);
    res.status(500).json({ error: 'Search failed. Please try again.' });
  }
});

// GET /api/tmdb/trailer/:type/:id
router.get('/trailer/:type/:id', async (req, res) => {
  const { type, id } = req.params;
  const key = `${type}:${id}`;
  const cached = trailerCache.get(key);
  if (cached) return res.json(cached);
  try {
    const data = await tmdbGet(`/${type}/${id}/videos`);
    const trailer = data.results.find(v => v.type === 'Trailer' && v.site === 'YouTube');
    const result = { key: trailer ? trailer.key : null };
    trailerCache.set(key, result);
    res.json(result);
  } catch {
    res.status(500).json({ error: 'Failed to fetch trailer' });
  }
});

// GET /api/tmdb/providers/:type/:id — streaming services in the user's own country
router.get('/providers/:type/:id', async (req, res) => {
  const { type, id } = req.params;
  const { country } = req.user;
  const key = `${type}:${id}:${country}`;
  const cached = providersCache.get(key);
  if (cached) return res.json(cached);
  try {
    const data = await tmdbGet(`/${type}/${id}/watch/providers`);
    const result = {
      country,
      providers: (data.results?.[country]?.flatrate || []).map(p => ({
        provider_id: p.provider_id,
        provider_name: p.provider_name,
        logo_path: p.logo_path ? `https://image.tmdb.org/t/p/w92${p.logo_path}` : null
      }))
    };
    providersCache.set(key, result);
    res.json(result);
  } catch {
    res.status(500).json({ error: 'Failed to fetch providers' });
  }
});

module.exports = router;
