const Hidden = require('../models/Hidden');
const Movie = require('../models/Movie');
const DIRECTORS = require('./directors');
const { createCache } = require('./cache');
const { mapLimit } = require('./mapLimit');
const { findDirector } = require('./people');
const { getTitle } = require('./titles');
const { toEntry } = require('./tmdb');
const { tmdbGet } = require('./tmdbClient');

const DAY = 24 * 60 * 60 * 1000;
const NEW_LANGUAGES = ['en', 'ml', 'ta', 'hi'];
const NEW_MOVIE_DAYS = 60;
const NEW_SERIES_DAYS = 120;
const NEW_SEASON_DAYS = 180;
const COMING_DAYS = 120;
const COMING_PER_LANGUAGE = 12;
const MAX_SHOWS_CHECKED = 60;
const PARALLEL = 6;
// Kids, news, reality, soap and talk: daily TV rather than series
const NOT_SERIES = '10762,10763,10764,10766,10767';

const discoverCache = createCache({ ttlMs: DAY / 4, maxEntries: 50 });

const dateString = (daysAgo = 0) => new Date(Date.now() - daysAgo * DAY).toISOString().slice(0, 10);
const keyOf = (m) => `${m.media_type}:${m.movie_id}`;

async function discover(type, language, params) {
  const query = { with_original_language: language, sort_by: 'popularity.desc', page: 1, ...params };
  const key = `${type}?${new URLSearchParams(query)}`;
  const cached = discoverCache.get(key);
  if (cached) return cached;
  const data = await tmdbGet(`/discover/${type}`, query);
  const entries = data.results.filter(m => m.poster_path)
    .map(m => ({ ...toEntry(m, type), release_date: m.release_date || m.first_air_date || '' }));
  discoverCache.set(key, entries);
  return entries;
}

// First of each language, then second of each..., so English doesn't push out the rest
function interleave(lists) {
  const longest = Math.max(0, ...lists.map(l => l.length));
  return Array.from({ length: longest }, (_, i) => lists.map(l => l[i])).flat().filter(Boolean);
}

const discoverAll = async (type, params) =>
  (await mapLimit(NEW_LANGUAGES, NEW_LANGUAGES.length, lang => discover(type, lang, params))).map(l => l || []);

const savedTitles = (userId) => Movie.find({ userId },
  'movie_id media_type title genres status watch_status rating date_watched date_added').lean();

// What the user has saved, and the titles not to offer them: watched ones and the ones they hid
async function getLibrary(userId) {
  const [saved, hidden] = await Promise.all([savedTitles(userId), Hidden.find({ userId }, 'media_type movie_id').lean()]);
  return { saved, skip: new Set([...saved.filter(m => m.status === 'watched'), ...hidden].map(keyOf)) };
}
const without = (skip, lists) => lists.map(list => list.filter(m => !skip.has(keyOf(m))));

const liked = (m) => m.watch_status !== 'dropped' && (m.rating == null || m.rating >= 6.5);
const weight = (m) => m.status === 'watchlist' ? 0.7 : m.rating != null ? m.rating / 10 : 0.6;

// The titles that say most about someone's taste: favourites, latest watches and newest watchlist picks
function pickSeeds(saved, count) {
  const watched = saved.filter(m => m.status === 'watched' && liked(m));
  const best = watched.filter(m => m.rating != null).sort((a, b) => b.rating - a.rating || b.date_watched - a.date_watched);
  const recent = [...watched].sort((a, b) => b.date_watched - a.date_watched);
  const wanted = saved.filter(m => m.status === 'watchlist').sort((a, b) => b.date_added - a.date_added);
  return [...new Set(interleave([best, recent, wanted]))].slice(0, count);
}

function favouriteGenres(saved, count = 5) {
  const totals = {};
  for (const m of saved.filter(liked)) for (const g of m.genres) totals[g] = (totals[g] || 0) + weight(m);
  return Object.entries(totals).sort((a, b) => b[1] - a[1]).slice(0, count).map(([name]) => name);
}

const overlap = (m, genres) => m.genres.filter(g => genres.includes(g)).length;

async function getSuggestions(userId, count = 30) {
  const { saved, skip } = await getLibrary(userId);
  const have = new Set([...skip, ...saved.map(keyOf)]);
  const seeds = pickSeeds(saved, 15);
  const found = new Map();

  const titles = await mapLimit(seeds, PARALLEL, m => getTitle(m.media_type, m.movie_id)).catch(() => []);
  titles.forEach((title, i) => {
    title?.recommendations.forEach((entry, position) => {
      const key = keyOf(entry);
      if (have.has(key)) return;
      const points = weight(seeds[i]) * (1 - position / 20);
      const seen = found.get(key) || { entry, score: 0, best: 0, because: null };
      seen.score += points; // recommended by several of your titles = a better match
      if (points > seen.best) Object.assign(seen, { best: points, because: seeds[i].title });
      found.set(key, seen);
    });
  });
  const items = [...found.values()].sort((a, b) => b.score - a.score)
    .map(({ entry, because }) => ({ ...entry, because }));

  // New accounts, and films TMDB has no recommendations for: fill up with popular ones of the same genres
  if (items.length < count) {
    const genres = favouriteGenres(saved);
    const popular = interleave(await discoverAll('movie', { 'vote_count.gte': 20 }))
      .filter(m => !have.has(keyOf(m)) && !found.has(keyOf(m)));
    const matching = genres.length ? popular.filter(m => overlap(m, genres)) : popular;
    items.push(...matching.map(m => ({ ...m, because: null })));
  }
  return { personal: seeds.length > 0, items: items.slice(0, count) };
}

async function getNewMovies(userId) {
  const [lists, { skip }] = await Promise.all([
    discoverAll('movie', {
      'primary_release_date.gte': dateString(NEW_MOVIE_DAYS), 'primary_release_date.lte': dateString()
    }),
    getLibrary(userId)
  ]);
  return interleave(without(skip, lists));
}

// The most awaited films of each language, by release date
async function getUpcomingMovies(userId) {
  const [lists, { skip }] = await Promise.all([
    discoverAll('movie', {
      'primary_release_date.gte': dateString(-1), 'primary_release_date.lte': dateString(-COMING_DAYS)
    }),
    getLibrary(userId)
  ]);
  return without(skip, lists).flatMap(list => list.slice(0, COMING_PER_LANGUAGE))
    .sort((a, b) => a.release_date.localeCompare(b.release_date));
}

// New series, narrowed down to the genres this person watches
async function getNewSeries(userId) {
  const [all, { saved, skip }] = await Promise.all([
    discoverAll('tv', {
      'first_air_date.gte': dateString(NEW_SERIES_DAYS), 'first_air_date.lte': dateString(),
      with_type: '2|4', // miniseries and scripted series
      without_genres: NOT_SERIES
    }),
    getLibrary(userId)
  ]);
  const lists = without(skip, all);
  const genres = favouriteGenres(saved);
  if (!genres.length) return interleave(lists);
  return interleave(lists.map(list => list.filter(m => overlap(m, genres))
    .sort((a, b) => overlap(b, genres) - overlap(a, genres))));
}

// Whether the user has probably seen this season already
function hasSeen(show, season) {
  if (show.season_ratings.length) return show.season_ratings.some(s => s.season === season.number);
  // Marked as watched without ticking seasons: assume everything out by then
  const when = show.date_watched || show.date_added;
  return when.toISOString().slice(0, 10) >= season.air_date;
}

// Shows the user watched or is watching, each with its seasons
async function followedShows(userId) {
  const shows = await Movie.find({
    userId, media_type: 'tv', watch_status: { $ne: 'dropped' },
    $or: [{ status: 'watched' }, { watch_status: 'ongoing' }]
  }).sort({ date_watched: -1, _id: -1 }).limit(MAX_SHOWS_CHECKED).lean();

  const titles = await mapLimit(shows, PARALLEL, m => getTitle('tv', m.movie_id));
  return shows.map((show, i) => ({ show, seasons: titles[i]?.seasons || [] }));
}

// Both season lists return the saved shows themselves, with the season added
async function getNewSeasons(userId) {
  const from = dateString(NEW_SEASON_DAYS), today = dateString();
  return (await followedShows(userId)).flatMap(({ show, seasons }) => {
    const season = seasons.filter(s => s.air_date <= today).at(-1);
    if (!season || season.air_date < from || hasSeen(show, season)) return [];
    return [{ ...show, new_season: season }];
  }).sort((a, b) => b.new_season.air_date.localeCompare(a.new_season.air_date));
}

async function getUpcomingSeasons(userId) {
  const today = dateString();
  return (await followedShows(userId)).flatMap(({ show, seasons }) => {
    const season = seasons.find(s => s.air_date > today);
    return season ? [{ ...show, new_season: season }] : [];
  }).sort((a, b) => a.new_season.air_date.localeCompare(b.new_season.air_date));
}

async function getDirectors(userId, language) {
  if (language) {
    const people = await mapLimit(DIRECTORS[language], PARALLEL, findDirector);
    return people.filter(Boolean);
  }
  // Directors of the user's own films, the ones with most of them first
  const films = (await savedTitles(userId)).filter(m => m.media_type === 'movie');
  const seeds = pickSeeds(films, 30);
  const titles = await mapLimit(seeds, PARALLEL, m => getTitle('movie', m.movie_id));
  const found = new Map();
  titles.forEach((title, i) => title?.directors.forEach(d => {
    const person = found.get(d.person_id) || { ...d, known_for: [], score: 0 };
    person.known_for.push(seeds[i].title);
    person.score += weight(seeds[i]);
    found.set(d.person_id, person);
  }));
  return [...found.values()].sort((a, b) => b.score - a.score).slice(0, 20)
    .map(({ person_id, name, photo, known_for }) => ({ person_id, name, photo, known_for: known_for.slice(0, 3) }));
}

module.exports = {
  getSuggestions, getNewMovies, getNewSeries, getNewSeasons, getUpcomingMovies, getUpcomingSeasons, getDirectors
};
