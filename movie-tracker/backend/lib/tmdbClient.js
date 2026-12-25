const axios = require('axios');

const TMDB_BASE = 'https://api.themoviedb.org/3';

// The one place that talks to TMDB, so the API key and timeout are always set
async function tmdbGet(path, params = {}, timeout = 8000) {
  const { data } = await axios.get(`${TMDB_BASE}${path}`, {
    params: { api_key: process.env.TMDB_API_KEY, ...params }, timeout
  });
  return data;
}

module.exports = { tmdbGet };
