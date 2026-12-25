const { createCache } = require('./cache');
const { tmdbGet } = require('./tmdbClient');
const { toEntry, roundRating } = require('./tmdb');

// A day, so new seasons show up soon after they air
const cache = createCache({ ttlMs: 24 * 60 * 60 * 1000, maxEntries: 1500 });

const photoUrl = (path) => path ? `https://image.tmdb.org/t/p/w185${path}` : null;
const toPerson = (p) => ({ person_id: p.id, name: p.name, photo: photoUrl(p.profile_path) });

// Everything the app needs to know about one title, in a single TMDB request
async function getTitle(type, id) {
  const key = `${type}:${id}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const data = await tmdbGet(`/${type}/${id}`, { append_to_response: 'credits,recommendations,external_ids' });
  // Shows have a different director per episode; their creators are the equivalent
  const makers = type === 'tv' ? data.created_by || []
    : (data.credits?.crew || []).filter(c => c.job === 'Director');
  const title = {
    overview: data.overview || '',
    tmdb_rating: roundRating(data.vote_average),
    imdb_id: data.external_ids?.imdb_id || null,
    total_seasons: data.number_of_seasons || null,
    runtime: data.runtime || null, // minutes, films only
    directors: makers.slice(0, 4).map(toPerson),
    cast: (data.credits?.cast || []).slice(0, 6).map(toPerson),
    // Season 0 is specials
    seasons: (data.seasons || []).filter(s => s.season_number > 0 && s.air_date)
      .map(s => ({ number: s.season_number, air_date: s.air_date })),
    recommendations: (data.recommendations?.results || [])
      .filter(m => m.poster_path && !m.adult && (!m.media_type || m.media_type === type))
      .slice(0, 15).map(m => toEntry(m, type))
  };
  cache.set(key, title);
  return title;
}

module.exports = { getTitle, toPerson, photoUrl };
