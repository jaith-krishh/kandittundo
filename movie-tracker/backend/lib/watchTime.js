const { createCache } = require('./cache');
const { countedSeasons } = require('./reviewExceptions');
const { getTitle } = require('./titles');
const { tmdbGet } = require('./tmdbClient');

// Minutes per season. Only numbers, so many fit; a week, because a running season gets longer.
const cache = createCache({ ttlMs: 7 * 24 * 60 * 60 * 1000, maxEntries: 5000 });
const MAX_APPENDED = 20; // TMDB's limit for one request

const average = (numbers) => numbers.length ? numbers.reduce((a, b) => a + b, 0) / numbers.length : 0;

// Length of the episodes that are out. An episode without a length counts as the average of its
// season, or as a usual episode of the show when the whole season has none.
function seasonMinutes(episodes = [], usual) {
  const today = new Date().toISOString().slice(0, 10);
  const aired = episodes.filter(e => e.air_date && e.air_date <= today);
  const known = aired.map(e => e.runtime).filter(Boolean);
  return aired.length * (average(known) || usual);
}

async function getSeasonsMinutes(id, seasons) {
  const keyOf = (season) => `${id}:${season}`;
  const minutes = new Map(seasons.map(s => [s, cache.get(keyOf(s))]));
  const missing = seasons.filter(s => minutes.get(s) === undefined);
  for (let i = 0; i < missing.length; i += MAX_APPENDED) {
    const part = missing.slice(i, i + MAX_APPENDED);
    const show = await tmdbGet(`/tv/${id}`, { append_to_response: part.map(s => `season/${s}`).join(',') });
    const usual = average(show.episode_run_time || []) || show.last_episode_to_air?.runtime || 0;
    for (const s of part) {
      minutes.set(s, seasonMinutes(show[`season/${s}`]?.episodes, usual));
      cache.set(keyOf(s), minutes.get(s));
    }
  }
  return [...minutes.values()].reduce((a, b) => a + b, 0);
}

// Time spent on a saved show: the seasons ticked as watched. A finished show without any ticked was seen in full.
async function getShowMinutes(show, year) {
  let seasons = [...new Set((show.season_ratings || []).map(s => s.season))];
  if (!seasons.length) {
    if (show.status !== 'watched' || show.watch_status === 'dropped') return 0;
    seasons = (await getTitle('tv', show.movie_id)).seasons.map(s => s.number);
  }
  return getSeasonsMinutes(show.movie_id, countedSeasons(show.movie_id, seasons, year));
}

module.exports = { getShowMinutes };
