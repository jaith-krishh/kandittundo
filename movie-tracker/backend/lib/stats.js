const Movie = require('../models/Movie');

const MONTHS_SHOWN = 12;
const TOP_COUNT = 8;

const countBy = (field) => ({ $group: { _id: field, count: { $sum: 1 } } });
const topOf = (field) => [
  { $match: { [field]: { $nin: [null, ''] } } },
  countBy(`$${field}`),
  { $sort: { count: -1, _id: 1 } },
  { $limit: TOP_COUNT }
];
const named = (rows) => rows.map(r => ({ name: r._id, count: r.count }));

// "+05:30" → 330
function offsetMinutes(tz) {
  const [h, m] = tz.slice(1).split(':').map(Number);
  return (h * 60 + m) * (tz[0] === '-' ? -1 : 1);
}

// "2026-12" for a date, as seen at a UTC offset such as "+05:30"
const monthKey = (date, tz) => new Date(date.getTime() + offsetMinutes(tz) * 60000).toISOString().slice(0, 7);

// The last 12 months, oldest first, with zeros for months nothing was watched
function fillMonths(rows, tz, now = new Date()) {
  const counts = Object.fromEntries(rows.map(r => [r._id, r.count]));
  const [year, month] = monthKey(now, tz).split('-').map(Number);
  return Array.from({ length: MONTHS_SHOWN }, (_, i) => {
    const key = new Date(Date.UTC(year, month - MONTHS_SHOWN + i, 1)).toISOString().slice(0, 7);
    return { name: key, count: counts[key] || 0 };
  });
}

async function getStats(userId, tz) {
  const watched = { userId, status: 'watched' };
  const dated = { $match: { date_watched: { $ne: null } } };
  const dateAs = (format) => ({ $dateToString: { date: '$date_watched', format, timezone: tz } });

  const [[r], recent] = await Promise.all([
    Movie.aggregate([
      { $match: watched },
      { $facet: {
        totals: [{ $group: {
          _id: null,
          total: { $sum: 1 },
          tv: { $sum: { $cond: [{ $eq: ['$media_type', 'tv'] }, 1, 0] } },
          avgRating: { $avg: '$rating' } // ignores titles without a rating
        } }],
        genres: [{ $unwind: '$genres' }, ...topOf('genres')],
        languages: topOf('original_language'),
        decades: [
          { $match: { release_year: /^\d{4}$/ } },
          countBy({ $concat: [{ $substrCP: ['$release_year', 0, 3] }, '0s'] }),
          { $sort: { _id: 1 } }
        ],
        // Rounded half up, so 7.5 counts as 8
        ratings: [{ $match: { rating: { $ne: null } } }, countBy({ $floor: { $add: ['$rating', 0.5] } })],
        months: [dated, countBy(dateAs('%Y-%m')), { $sort: { _id: -1 } }, { $limit: MONTHS_SHOWN * 2 }],
        years: [dated, countBy(dateAs('%Y')), { $sort: { _id: 1 } }]
      } }
    ]),
    Movie.find(watched).sort({ date_watched: -1, _id: -1 }).limit(5)
      .select('title poster_url rating date_watched genres')
  ]);

  const { total = 0, tv = 0, avgRating = null } = r.totals[0] || {};
  const ratingCounts = Object.fromEntries(r.ratings.map(x => [x._id, x.count]));
  return {
    total, tv, movies: total - tv,
    avgRating: avgRating == null ? null : avgRating.toFixed(1),
    genres: named(r.genres),
    languages: named(r.languages),
    decades: named(r.decades),
    ratings: r.ratings.length
      ? Array.from({ length: 11 }, (_, i) => ({ name: String(i), count: ratingCounts[i] || 0 }))
      : [],
    months: fillMonths(r.months, tz),
    years: named(r.years),
    recent
  };
}

module.exports = { getStats, fillMonths, monthKey, offsetMinutes };
