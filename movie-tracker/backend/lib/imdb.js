const axios = require('axios');
const Rating = require('../models/Rating');
const { getTitle } = require('./titles');

// Only the IMDb score comes from OMDb (free key: https://www.omdbapi.com/apikey.aspx, 1000 lookups
// a day). Everything else about a title comes from TMDB.
const DAY = 24 * 60 * 60 * 1000;
const RATED_FOR = 7 * DAY;
const UNRATED_FOR = DAY; // new releases can get their first score any day
const PAUSE_MS = 60 * 60 * 1000;
// Looked up in the background for the Home page; leaves the rest of the day's 1000 for opened film cards
const BACKGROUND_PER_DAY = 500;

let pausedUntil = 0;

const isFresh = (saved) => Date.now() - saved.checkedAt < (saved.rating == null ? UNRATED_FOR : RATED_FOR);
const canAsk = () => Boolean(process.env.OMDB_API_KEY) && Date.now() >= pausedUntil;

// The score, null when IMDb has none, or undefined when it couldn't be looked up
async function askOmdb(imdbId) {
  if (!/^tt\d+$/.test(imdbId || '')) return null;
  try {
    const { data } = await axios.get('https://www.omdbapi.com/', {
      params: { apikey: process.env.OMDB_API_KEY, i: imdbId }, timeout: 4000
    });
    return Number(data.imdbRating) || null; // "N/A" when unrated
  } catch (err) {
    // 401 = daily limit reached or a wrong key: asking again right away is pointless.
    // Only the message is logged, never the key.
    if (err.response?.status === 401) pausedUntil = Date.now() + PAUSE_MS;
    console.error('IMDb rating lookup failed:', err.response?.data?.Error || err.message);
    return undefined;
  }
}

// Same three answers. An older score is better than none when OMDb can't be asked.
async function getImdbRating(type, id) {
  const title = { media_type: type, movie_id: Number(id) };
  const saved = await Rating.findOne(title).lean();
  if (saved && isFresh(saved)) return saved.rating;
  if (!canAsk()) return saved?.rating ?? undefined;

  const rating = await askOmdb((await getTitle(type, id)).imdb_id);
  if (rating === undefined) return saved?.rating ?? undefined;
  await Rating.updateOne(title, { rating, checkedAt: new Date() }, { upsert: true });
  return rating;
}

const keyOf = (m) => `${m.media_type}:${m.movie_id}`;
const waiting = new Map();
let working = false;
let budget = { day: '', left: 0 };

// One title at a time, in the background
async function work() {
  if (working) return;
  working = true;
  try {
    while (waiting.size && canAsk()) {
      const today = new Date().toISOString().slice(0, 10);
      if (budget.day !== today) budget = { day: today, left: BACKGROUND_PER_DAY };
      if (budget.left-- <= 0) break;
      const [key, m] = waiting.entries().next().value;
      waiting.delete(key);
      await getImdbRating(m.media_type, m.movie_id).catch(err => console.error('IMDb rating error:', err.message));
    }
  } finally {
    waiting.clear(); // whatever is left is asked for again by the next visit
    working = false;
  }
}

// Adds the scores that are already known. With lookUp, the missing ones are fetched for next time.
async function withImdbRatings(titles, { lookUp = false } = {}) {
  if (!titles.length) return titles;
  const saved = await Rating.find({ movie_id: { $in: titles.map(m => m.movie_id) } }).lean();
  const known = new Map(saved.map(r => [keyOf(r), r]));
  if (lookUp && canAsk()) {
    for (const m of titles) {
      const rating = known.get(keyOf(m));
      if (!rating || !isFresh(rating)) waiting.set(keyOf(m), m);
    }
    work();
  }
  return titles.map(m => ({ ...m, imdb_rating: known.get(keyOf(m))?.rating ?? null }));
}

module.exports = { getImdbRating, withImdbRatings };
