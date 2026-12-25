const { createCache } = require('./cache');
const { tmdbGet } = require('./tmdbClient');
const { toEntry } = require('./tmdb');
const { toPerson } = require('./titles');

const DAY = 24 * 60 * 60 * 1000;
const searchCache = createCache({ ttlMs: DAY, maxEntries: 1000 });
const personCache = createCache({ ttlMs: DAY, maxEntries: 300 });

const DEPARTMENT = { director: 'Directing', actor: 'Acting' };
// The film industries the app focuses on; people working in them are listed first
const FOCUS_LANGUAGES = ['en', 'ml', 'ta', 'hi', 'te', 'kn'];
// Talk shows, news and reality TV: guest appearances, not roles
const APPEARANCE_GENRES = [10763, 10764, 10767];

async function searchPeople(q, role) {
  const key = `${role}::${q.toLowerCase()}`;
  const cached = searchCache.get(key);
  if (cached) return cached;

  const data = await tmdbGet('/search/person', { query: q, page: 1 });
  // Plenty of directors are filed under "Acting" and the other way round, so people from
  // another department are listed later rather than left out
  const score = (p) => (p.known_for_department === DEPARTMENT[role] ? 2 : 0)
    + ((p.known_for || []).some(m => FOCUS_LANGUAGES.includes(m.original_language)) ? 1 : 0);
  const people = data.results.filter(p => !p.adult)
    .sort((a, b) => score(b) - score(a))
    .slice(0, 10)
    .map(p => ({
      ...toPerson(p),
      department: p.known_for_department || null,
      known_for: (p.known_for || []).map(m => m.title || m.name).filter(Boolean).slice(0, 3)
    }));
  searchCache.set(key, people);
  return people;
}

// Finds a well-known director by name
async function findDirector(name) {
  const people = await searchPeople(name, 'director');
  return people.find(p => p.name.toLowerCase() === name.toLowerCase()) || people[0];
}

// One entry per title: people can have several jobs or characters in the same one
function toFilms(credits, roleOf) {
  const films = new Map();
  for (const c of credits) {
    if (c.adult || (c.media_type !== 'movie' && c.media_type !== 'tv')) continue;
    const key = `${c.media_type}:${c.id}`;
    if (!films.has(key)) films.set(key, {
      ...toEntry(c, c.media_type),
      release_date: c.release_date || c.first_air_date || '',
      vote_count: c.vote_count || 0,
      popularity: c.popularity || 0,
      role: roleOf(c)
    });
  }
  return [...films.values()];
}

// A person and every film or show they directed or acted in
async function getPerson(id) {
  const cached = personCache.get(id);
  if (cached) return cached;

  const data = await tmdbGet(`/person/${id}`, { append_to_response: 'combined_credits' });
  const { cast = [], crew = [] } = data.combined_credits || {};
  const person = {
    ...toPerson(data),
    department: data.known_for_department || null,
    biography: (data.biography || '').slice(0, 1500),
    directed: toFilms(crew.filter(c => c.job === 'Director'), () => null),
    acted: toFilms(cast.filter(c => !(c.genre_ids || []).some(g => APPEARANCE_GENRES.includes(g))), c => c.character || null)
  };
  personCache.set(id, person);
  return person;
}

module.exports = { searchPeople, findDirector, getPerson };
