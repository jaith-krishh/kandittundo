const { test } = require('node:test');
const assert = require('node:assert/strict');
const { setup, login, movie } = require('./helpers');
const Movie = require('../models/Movie');

setup();

const add = async (me, ...docs) => {
  const out = [];
  for (const d of docs) out.push((await me.post('/movies').send(movie(d)).expect(201)).body);
  return out;
};

test('adds a title once and refuses the duplicate, but allows a TV show with the same TMDB id', async () => {
  const me = await login();
  await me.post('/movies').send(movie({ movie_id: 900 })).expect(201);
  await me.post('/movies').send(movie({ movie_id: 900 })).expect(409);
  await me.post('/movies').send(movie({ movie_id: 900, media_type: 'tv' })).expect(201);
});

test('pages through the list without repeating or skipping titles that tie', async () => {
  const me = await login();
  await Movie.insertMany(Array.from({ length: 25 }, () => ({ ...movie({ rating: 7 }), userId: me.user._id })));
  const seen = new Set();
  for (const offset of [0, 10, 20]) {
    const { body } = await me.get(`/movies?status=watched&sortBy=rating&limit=10&offset=${offset}`).expect(200);
    assert.equal(body.total, 25);
    body.movies.forEach(m => seen.add(m._id));
  }
  assert.equal(seen.size, 25);
});

test('never returns more than the maximum page size', async () => {
  const me = await login();
  await Movie.insertMany(Array.from({ length: 210 }, () => ({ ...movie(), userId: me.user._id })));
  assert.equal((await me.get('/movies?limit=99999')).body.movies.length, 200);
  assert.equal((await me.get('/movies')).body.movies.length, 60);
});

test('filters by genre, rating, type and title, treating the search text literally', async () => {
  const me = await login();
  await add(me,
    { title: 'What? (2020)', genres: ['Drama'], rating: 8 },
    { title: 'Whatever', genres: ['Comedy'], rating: 4 },
    { title: 'Show', genres: ['Crime'], rating: 9, media_type: 'tv' });
  const titles = async (qs) => (await me.get(`/movies?${qs}`).expect(200)).body.movies.map(m => m.title).sort();
  assert.deepEqual(await titles('q=what%3F%20('), ['What? (2020)']);
  assert.deepEqual(await titles('q=.*'), []);
  assert.deepEqual(await titles('genre=Drama&genre=Comedy'), ['What? (2020)', 'Whatever']);
  assert.deepEqual(await titles('minRating=5&maxRating=8.5'), ['What? (2020)']);
  assert.deepEqual(await titles('mediaType=tv'), ['Show']);
});

test('one user can never see, change, delete or rank another user\'s titles', async () => {
  const [alice, bob] = [await login(), await login()];
  const [m] = await add(alice, { rating: 5 });
  assert.equal((await bob.get('/movies')).body.total, 0);
  await bob.put(`/movies/${m._id}`).send({ rating: 1 }).expect(404);
  await bob.del(`/movies/${m._id}`);
  await bob.put('/movies/ranking').send({ year: 0, ids: [m._id] }).expect(200, { ranked: 0 });
  const kept = await Movie.findById(m._id);
  assert.equal(kept.rating, 5);
  assert.equal(kept.rank, null);
});

test('ignores fields the client may not set', async () => {
  const [alice, bob] = [await login(), await login()];
  const { body } = await alice.post('/movies').send(movie({ userId: bob.user._id, rank: 1 })).expect(201);
  assert.equal(body.userId, String(alice.user._id));
  assert.equal(body.rank, null);
  const { body: updated } = await alice.put(`/movies/${body._id}`).send({ userId: bob.user._id, rank: 3, rating: 6 }).expect(200);
  assert.equal(updated.userId, String(alice.user._id));
  assert.equal(updated.rank, null);
  assert.equal(updated.rating, 6);
});

test('rejects bad values with 400', async () => {
  const me = await login();
  await me.post('/movies').send(movie({ rating: 11 })).expect(400);
  await me.post('/movies').send(movie({ poster_url: 'https://evil.test/x.png' })).expect(400);
  await me.post('/movies').send(movie({ season_ratings: Array.from({ length: 501 }, () => ({ season: 1 })) })).expect(400);
  await me.post('/movies').send().expect(400);
  await me.put('/movies/not-an-id').send({ rating: 5 }).expect(400);
});

test('the date watched can be set, changed and cleared', async () => {
  const me = await login();
  const [m] = await add(me, { date_watched: '2020-05-01T12:00:00.000Z' });
  assert.equal(m.date_watched, '2020-05-01T12:00:00.000Z');
  const change = async (date_watched) => (await me.put(`/movies/${m._id}`).send({ date_watched }).expect(200)).body.date_watched;
  assert.equal(await change('2019-01-02T12:00:00.000Z'), '2019-01-02T12:00:00.000Z');
  assert.equal(await change(null), null);
});

test('a watched season without a rating is kept', async () => {
  const me = await login();
  const [m] = await add(me, { media_type: 'tv', season_ratings: [{ season: 1, rating: null }, { season: 2, rating: 8 }] });
  assert.deepEqual(m.season_ratings.map(s => [s.season, s.rating]), [[1, null], [2, 8]]);
});

test('every year has its own ranking', async () => {
  const me = await login();
  const on = (date_watched, title) => ({ title, date_watched });
  const [a, b, c, d, e] = await add(me, on('2026-03-01T10:00:00Z', 'A'), on('2025-12-31T20:00:00Z', 'B'), // 2026 in India
    on('2025-05-01T10:00:00Z', 'C'), on('2025-06-01T10:00:00Z', 'D'), on(null, 'E'));
  const URL = '/movies/ranking?tz=%2B05:30';
  const ranks = async () => Object.fromEntries((await me.get(URL)).body.map(m => [m.title, m.rank && `${m.year}#${m.rank}`]));
  const save = (year, ...ids) => me.put(URL).send({ year, ids: ids.map(m => m._id) });

  // An order from before there were years is split up, and kept
  for (const [m, rank] of [[d, 1], [b, 2], [e, 3], [c, 4], [a, 5]]) await Movie.updateOne({ _id: m._id }, { $set: { rank }, $unset: { rank_year: 1 } });
  assert.deepEqual(await ranks(), { A: '2026#2', B: '2026#1', C: '2025#2', D: '2025#1', E: '0#1' });

  await save(2026, a, b, c).expect(200, { ranked: 2 }); // C is from another year
  assert.deepEqual(await ranks(), { A: '2026#1', B: '2026#2', C: '2025#2', D: '2025#1', E: '0#1' });
  await save(2025, c).expect(200, { ranked: 1 });
  assert.deepEqual(await ranks(), { A: '2026#1', B: '2026#2', C: '2025#1', D: null, E: '0#1' });

  // On another date it starts unranked, and a deleted title leaves no gap
  await me.put(`/movies/${c._id}`).send({ date_watched: '2026-07-01T10:00:00Z' }).expect(200);
  await me.del(`/movies/${a._id}`).expect(200);
  assert.deepEqual(await ranks(), { B: '2026#1', C: null, D: null, E: '0#1' });

  await save(2026, b, b).expect(400);
  await me.put(URL).send({ year: 2026, ids: ['x'] }).expect(400);
  await me.put(URL).send({ ids: [b._id] }).expect(400);
  await me.put(URL).send({}).expect(400);
});

test('shows still being watched can be listed with the watched ones, across pages', async () => {
  const me = await login();
  const show = (title, fields) => ({ title, media_type: 'tv', status: 'watchlist', ...fields });
  await add(me, { title: 'Old', date_watched: '2026-01-01T10:00:00Z' }, { title: 'New', date_watched: '2026-05-01T10:00:00Z', genres: ['Drama'] },
    show('Dark', { watch_status: 'ongoing', genres: ['Drama'] }), show('Lost', { watch_status: 'ongoing' }), show('Not started'));
  const list = async (query) => {
    const { body } = await me.get(`/movies?status=watched&sortBy=date_watched&${query}`).expect(200);
    return `${body.movies.map(m => m.title).join(' ')} (${body.total})`;
  };
  assert.equal(await list(''), 'New Old (2)');
  assert.equal(await list('ongoing=first'), 'Lost Dark New Old (4)');
  assert.equal(await list('ongoing=last'), 'New Old Lost Dark (4)');
  assert.equal(await list('ongoing=first&limit=3'), 'Lost Dark New (4)');
  assert.equal(await list('ongoing=first&limit=3&offset=3'), 'Old (4)');
  assert.equal(await list('ongoing=last&limit=1&offset=2'), 'Lost (4)');
  assert.equal(await list('ongoing=last&offset=9'), ' (4)');
  assert.equal(await list('ongoing=first&genre=Drama'), 'Dark New (2)');
  assert.equal(await list('ongoing=first&watchStatus=ongoing'), 'Lost Dark (2)');
  const { body } = await me.get('/movies?status=watchlist').expect(200);
  assert.equal(body.total, 3); // still on the watchlist too
});

test('bulk add counts added, duplicate and failed titles', async () => {
  const me = await login();
  const [one, two] = [movie(), movie()];
  await me.post('/movies/bulk').send({ movies: [one, two, one, movie({ rating: 99 })] })
    .expect(200, { added: 2, duplicates: 1, failed: 1 });
});

test('stats count watched titles only, in the visitor\'s time zone', async () => {
  const me = await login();
  const now = new Date();
  // 20:00 UTC on the last day of the previous month is already this month in India
  const edge = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0, 20));
  await add(me,
    { rating: 7.5, genres: ['Drama', 'Crime'], original_language: 'ml', release_year: '1999', date_watched: edge },
    { rating: 8, genres: ['Drama'], original_language: 'en', release_year: '2024', date_watched: null },
    { media_type: 'tv', genres: ['Comedy'], original_language: 'ml', release_year: 'N/A' },
    { status: 'watchlist', genres: ['Horror'], rating: null });

  const { body } = await me.get('/movies/stats/summary?tz=%2B05:30').expect(200);
  assert.deepEqual([body.total, body.movies, body.tv, body.avgRating], [3, 2, 1, '7.8']);
  assert.deepEqual(body.genres[0], { name: 'Drama', count: 2 });
  assert.ok(!body.genres.some(g => g.name === 'Horror'));
  assert.deepEqual(body.languages, [{ name: 'ml', count: 2 }, { name: 'en', count: 1 }]);
  assert.deepEqual(body.decades, [{ name: '1990s', count: 1 }, { name: '2020s', count: 1 }]);
  assert.equal(body.ratings.find(r => r.name === '8').count, 2);
  assert.equal(body.months.length, 12);

  const monthOf = (months) => months.find(m => m.count)?.name;
  const { body: utc } = await me.get('/movies/stats/summary').expect(200);
  assert.notEqual(monthOf(body.months), monthOf(utc.months));
  await me.get('/movies/stats/summary?tz=nonsense').expect(200);
});

test('stats work for someone with nothing watched', async () => {
  const { body } = await (await login()).get('/movies/stats/summary').expect(200);
  assert.equal(body.total, 0);
  assert.equal(body.avgRating, null);
  assert.deepEqual(body.ratings, []);
});

test('the watchlist can be filtered by language and sorted by title, score and year', async () => {
  const me = await login();
  const add = (title, original_language, tmdb_rating, release_year) =>
    me.post('/movies').send(movie({ title, original_language, tmdb_rating, release_year, status: 'watchlist' })).expect(201);
  await add('banana', 'ml', 9, '1999');
  await add('Apple', 'ml', null, '2024');
  await add('Cherry', 'ta', 7, '2010');
  const titles = async (query) => (await me.get(`/movies?status=watchlist&${query}`).expect(200)).body.movies.map(m => m.title);
  assert.deepEqual(await titles('sortBy=title&sortOrder=asc'), ['Apple', 'banana', 'Cherry']);
  assert.deepEqual(await titles('sortBy=tmdb_rating'), ['banana', 'Cherry', 'Apple']);
  assert.deepEqual(await titles('sortBy=release_year'), ['Apple', 'Cherry', 'banana']);
  assert.deepEqual(await titles('sortBy=title&sortOrder=asc&language=ml'), ['Apple', 'banana']);
});
