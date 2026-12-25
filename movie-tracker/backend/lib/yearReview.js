const Movie = require('../models/Movie');
const { mapLimit } = require('./mapLimit');
const { rankByYear } = require('./ranking');
const { monthKey, offsetMinutes } = require('./stats');
const { getTitle } = require('./titles');

const TOP = 5;
const BEST = 10;
const MAX_LOOKUPS = 1000; // stays below the size of the title cache
const PARALLEL = 10;
// Months that say nothing about the year, because many older films were added at once
const SKIPPED_MONTHS = ['2026-03'];

// Most frequent first, A-Z when equal
const countUp = (names) => {
  const counts = new Map();
  for (const n of names) if (n) counts.set(n, (counts.get(n) || 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
};

// Titles watched in a calendar year, as seen in the user's time zone
function watchedIn(userId, year, tz) {
  const start = (y) => new Date(Date.UTC(y, 0, 1) - offsetMinutes(tz) * 60000);
  return Movie.find({ userId, status: 'watched', date_watched: { $gte: start(year), $lt: start(year + 1) } })
    .select('movie_id media_type title poster_url release_year genres original_language rating date_watched rank rank_year')
    .sort({ date_watched: 1, _id: 1 }).lean();
}

// The user's own order comes first; places they haven't filled go to the highest rated of the rest
function bestOf(titles) {
  const ranked = titles.filter(m => m.rank != null).sort((a, b) => a.rank - b.rank);
  const rest = titles.filter(m => m.rank == null && m.rating != null)
    .sort((a, b) => b.rating - a.rating || b.date_watched - a.date_watched);
  return { ownOrder: ranked.length > 0, best: [...ranked, ...rest].slice(0, BEST) };
}

async function getYearReview(userId, year, tz) {
  const [titles, before] = await Promise.all([watchedIn(userId, year, tz), watchedIn(userId, year - 1, tz)]);
  const rated = titles.filter(m => m.rating != null);
  const months = Array.from({ length: 12 }, (_, i) => ({ name: `${year}-${String(i + 1).padStart(2, '0')}`, count: 0 }));
  for (const m of titles) months[new Date(m.date_watched.getTime() + offsetMinutes(tz) * 60000).getUTCMonth()].count++;
  const films = titles.filter(m => m.media_type === 'movie').length;
  return {
    year,
    total: titles.length,
    films,
    shows: titles.length - films,
    lastYear: before.length,
    avgRating: rated.length ? (rated.reduce((sum, m) => sum + m.rating, 0) / rated.length).toFixed(1) : null,
    ...bestOf(rankByYear(titles, tz)),
    months,
    genres: countUp(titles.flatMap(m => m.genres)).slice(0, TOP),
    languages: countUp(titles.map(m => m.original_language)).slice(0, TOP)
  };
}

// Needs a TMDB request per film the first time, so it is loaded separately.
// Films only: nobody knows how many episodes of a show were watched.
async function getYearPeople(userId, year, tz) {
  const films = rankByYear(await watchedIn(userId, year, tz), tz).filter(m => m.media_type === 'movie').slice(-MAX_LOOKUPS);
  const details = await mapLimit(films, PARALLEL, m => getTitle('movie', m.movie_id));
  const minutes = details.reduce((sum, d) => sum + (d?.runtime || 0), 0);

  // Directors and actors come from the new films of the year, the user's favourites first
  const newFilms = films.map((m, i) => ({ ...m, details: details[i] }))
    .filter(m => m.release_year === String(year) && !SKIPPED_MONTHS.includes(monthKey(m.date_watched, tz)))
    .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || (b.rating ?? -1) - (a.rating ?? -1));
  const people = (field) => {
    const found = new Map();
    for (const { details: d } of newFilms) {
      for (const p of d?.[field] || []) {
        const seen = found.get(p.person_id) || { ...p, count: 0 };
        seen.count++;
        found.set(p.person_id, seen);
      }
    }
    // With as many films, whoever made the user's higher placed film stays first
    return [...found.values()].sort((a, b) => b.count - a.count).slice(0, TOP);
  };
  return { hours: Math.round(minutes / 60), directors: people('directors'), actors: people('cast') };
}

module.exports = { getYearReview, getYearPeople };
