const Movie = require('../models/Movie');
const { offsetMinutes } = require('./stats');

// Every year has its own ranking, of the titles watched in it. Titles without a date share year 0.
const NO_DATE = 0;

const yearOf = (date, tz) => date ? new Date(date.getTime() + offsetMinutes(tz) * 60000).getUTCFullYear() : NO_DATE;

// Adds `year` and the position within that year (1 = best, null = not ranked).
// A rank counts only for the year it was given in, so a title moved to another date starts unranked there.
// Ranks from before there were years have no rank_year: they keep their order, split up by year.
function rankByYear(movies, tz) {
  const dated = movies.map(({ rank_year, ...m }) => {
    const year = yearOf(m.date_watched, tz);
    return { ...m, year, rank: rank_year == null || rank_year === year ? m.rank ?? null : null };
  });
  const position = {};
  const ranks = new Map(dated.filter(m => m.rank != null).sort((a, b) => a.rank - b.rank)
    .map(m => [m, position[m.year] = (position[m.year] || 0) + 1]));
  return dated.map(m => ({ ...m, rank: ranks.get(m) ?? null }));
}

// ids: best first. Titles of that year left out become unranked.
async function saveRanking(userId, year, ids, tz) {
  const watched = await Movie.find({ userId, status: 'watched' }, 'rank rank_year date_watched').lean();
  const inYear = new Map(watched.filter(m => yearOf(m.date_watched, tz) === year).map(m => [String(m._id), m]));
  // Ignore titles that were deleted or moved in another tab (or never belonged to this user)
  const ranks = new Map(ids.filter(id => inYear.has(id)).map((id, i) => [id, i + 1]));
  const changed = [...inYear].filter(([id, m]) => (m.rank ?? null) !== (ranks.get(id) ?? null) || (m.rank != null && m.rank_year !== year));
  if (changed.length) {
    await Movie.bulkWrite(changed.map(([id]) => ({
      updateOne: { filter: { _id: id, userId }, update: { $set: { rank: ranks.get(id) ?? null, rank_year: year } } }
    })));
  }
  return ranks.size;
}

module.exports = { rankByYear, saveRanking };
