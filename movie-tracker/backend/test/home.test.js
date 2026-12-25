const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ctx, setup, login, anon, movie } = require('./helpers');
const Hidden = require('../models/Hidden');

setup();

const daysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
let nextId = 50000; // titles are cached between tests, so never reuse an id
const raw = (fields = {}) => ({ id: ++nextId, title: `Raw ${nextId}`, name: `Raw ${nextId}`, poster_path: '/p.jpg', genre_ids: [18], original_language: 'en', ...fields });

test('the home page needs a login', async () => {
  for (const part of ['suggestions', 'new-movies', 'new-series', 'new-seasons', 'upcoming-movies', 'upcoming-seasons', 'directors']) {
    await anon('get', `/api/home/${part}`).expect(401);
  }
});

test('a new account gets popular films, and a TMDB outage is an error rather than an empty page', async () => {
  const me = await login();
  ctx.tmdb = () => { throw new Error('down'); };
  await me.get('/home/suggestions').expect(500);
  const film = raw();
  ctx.tmdb = (path, params) => ({ results: params.with_original_language === 'ml' ? [film] : [] });
  const { body } = await me.get('/home/suggestions').expect(200);
  assert.equal(body.personal, false);
  assert.deepEqual(body.items.map(m => m.movie_id), [film.id]);
});

test('suggestions come from saved titles, best matches first, without ones already saved', async () => {
  const me = await login();
  const [both, one, saved] = [raw(), raw(), raw()];
  const loved = movie({ movie_id: ++nextId, title: 'Loved', rating: 9.5, date_watched: new Date() });
  const wanted = movie({ movie_id: ++nextId, title: 'Wanted', status: 'watchlist' });
  const hated = movie({ movie_id: ++nextId, title: 'Hated', rating: 2, date_watched: new Date() });
  for (const m of [loved, wanted, hated, movie({ movie_id: saved.id })]) await me.post('/movies').send(m).expect(201);
  const asked = [];
  ctx.tmdb = (path) => {
    asked.push(path);
    if (path === `/movie/${loved.movie_id}`) return { recommendations: { results: [saved, one, both] } };
    if (path === `/movie/${wanted.movie_id}`) return { recommendations: { results: [both] } };
    return { results: [] };
  };
  const { body } = await me.get('/home/suggestions').expect(200);
  assert.equal(body.personal, true);
  assert.deepEqual(body.items.slice(0, 2).map(m => [m.movie_id, m.because]), [[both.id, 'Loved'], [one.id, 'Loved']]);
  assert.ok(!asked.includes(`/movie/${hated.movie_id}`));
});

test('new movies mix the four languages and skip one that fails', async () => {
  const me = await login();
  const lists = { en: [raw(), raw()], ml: [raw({ original_language: 'ml' })], hi: [raw({ original_language: 'hi' }), raw({ poster_path: null })] };
  ctx.tmdb = (path, params) => {
    assert.equal(path, '/discover/movie');
    assert.equal(params['primary_release_date.lte'], daysAgo(0));
    if (params.with_original_language === 'ta') throw new Error('timeout');
    return { results: lists[params.with_original_language] };
  };
  const { body } = await me.get('/home/new-movies').expect(200);
  assert.deepEqual(body.map(m => m.original_language), ['en', 'ml', 'hi', 'en']);
});

test('new series only show genres the user watches', async () => {
  const me = await login();
  await me.post('/movies').send(movie({ genres: ['Crime'], rating: 9 })).expect(201);
  const [crime, comedy] = [raw({ genre_ids: [80] }), raw({ genre_ids: [35] })];
  ctx.tmdb = (path, params) => ({ results: params.with_original_language === 'en' ? [comedy, crime] : [] });
  const { body } = await me.get('/home/new-series').expect(200);
  assert.deepEqual(body.map(m => m.movie_id), [crime.id]);
});

test('new movies and series leave out watched titles but keep watchlisted ones', async () => {
  // Works with whatever the tests above left in the cache
  for (const part of ['new-movies', 'new-series']) {
    const me = await login();
    const [first, second] = (await me.get(`/home/${part}`).expect(200)).body;
    await me.post('/movies').send({ ...first, status: 'watched' }).expect(201);
    await me.post('/movies').send({ ...second, status: 'watchlist' }).expect(201);
    const after = (await me.get(`/home/${part}`).expect(200)).body.map(m => m.movie_id);
    assert.ok(!after.includes(first.movie_id), part);
    assert.ok(after.includes(second.movie_id), part);
  }
});

test('new seasons: only recent ones the user has not seen, of shows they watch', async () => {
  const me = await login();
  const shows = {};
  const add = async (name, fields, seasons) => {
    const m = movie({ movie_id: ++nextId, media_type: 'tv', title: name, ...fields });
    shows[`/tv/${m.movie_id}`] = { seasons: seasons.map(([n, d]) => ({ season_number: n, air_date: d })) };
    await me.post('/movies').send(m).expect(201);
  };
  const s1 = [{ season: 1, rating: 8 }];
  const old = new Date(Date.now() - 400 * 864e5);
  await add('New season', { season_ratings: s1, date_watched: old }, [[0, daysAgo(1)], [1, daysAgo(500)], [2, daysAgo(10)], [3, daysAgo(-30)]]);
  await add('Seen it', { season_ratings: [...s1, { season: 2, rating: 7 }] }, [[1, daysAgo(500)], [2, daysAgo(10)]]);
  await add('Aired long ago', { season_ratings: s1 }, [[2, daysAgo(300)]]);
  await add('Watched whole', { date_watched: new Date() }, [[2, daysAgo(10)]]);
  await add('Watched before it aired', { date_watched: old }, [[2, daysAgo(20)]]);
  await add('Dropped', { season_ratings: s1, watch_status: 'dropped' }, [[2, daysAgo(10)]]);
  await add('Not started', { status: 'watchlist' }, [[2, daysAgo(10)]]);
  await add('Watching', { status: 'watchlist', watch_status: 'ongoing', season_ratings: s1 }, [[2, daysAgo(5)]]);
  ctx.tmdb = (path) => shows[path];
  const { body } = await me.get('/home/new-seasons').expect(200);
  assert.deepEqual(body.map(m => [m.title, m.new_season.number]),
    [['Watching', 2], ['New season', 2], ['Watched before it aired', 2]]);
  await me.get(`/movies/${body[0]._id}`).expect(200);
  await (await login()).get(`/movies/${body[0]._id}`).expect(404);
});

test('coming soon: next seasons of followed shows, and films by date', async () => {
  const me = await login();
  const id = ++nextId;
  await me.post('/movies').send(movie({ movie_id: id, media_type: 'tv', title: 'Returning', season_ratings: [{ season: 1, rating: 9 }] })).expect(201);
  await me.post('/movies').send(movie({ movie_id: ++nextId, media_type: 'tv', title: 'Not started', status: 'watchlist' })).expect(201);
  const [late, soon] = [raw({ release_date: daysAgo(-60) }), raw({ release_date: daysAgo(-3) })];
  ctx.tmdb = (path, params) => {
    if (path.startsWith('/tv/')) return { seasons: [[1, 400], [2, -20], [3, -400]].map(([n, d]) => ({ season_number: n, air_date: daysAgo(d) })) };
    assert.equal(params['primary_release_date.gte'], daysAgo(-1));
    return { results: params.with_original_language === 'ml' ? [late, soon] : [] };
  };
  const seasons = (await me.get('/home/upcoming-seasons').expect(200)).body;
  assert.deepEqual(seasons.map(m => [m.title, m.new_season.number]), [['Returning', 2]]);
  assert.deepEqual((await me.get('/home/new-seasons').expect(200)).body, []);
  const films = (await me.get('/home/upcoming-movies').expect(200)).body;
  assert.deepEqual(films.map(m => m.movie_id), [soon.id, late.id]);
});

test('"not interested" hides a title for this user only, until undone', async () => {
  const [me, other] = [await login(), await login()];
  const list = async (who) => (await who.get('/home/new-movies').expect(200)).body.map(m => m.movie_id);
  const [first] = await list(me);
  const title = { media_type: 'movie', movie_id: first };
  await me.post('/home/hidden').send(title).expect(200);
  await me.post('/home/hidden').send(title).expect(200);
  assert.ok(!(await list(me)).includes(first));
  assert.ok((await list(other)).includes(first));
  await other.del(`/home/hidden/movie/${first}`).expect(200);
  assert.ok(!(await list(me)).includes(first));
  await me.del(`/home/hidden/movie/${first}`).expect(200);
  assert.ok((await list(me)).includes(first));
  await me.post('/home/hidden').send({ media_type: 'person', movie_id: 1 }).expect(400);
  await me.post('/home/hidden').send({ media_type: 'movie', movie_id: { $gt: 0 } }).expect(400);
  await me.del('/home/hidden/movie/abc').expect(400);
  await me.post('/home/hidden').send(title).expect(200);
  await me.del('/auth/account').expect(200);
  assert.equal(await Hidden.countDocuments({ userId: me.user._id }), 0);
});

test('directors: from the user\'s own films, or well-known ones per language', async () => {
  const me = await login();
  const ids = [++nextId, ++nextId, ++nextId];
  for (const id of ids) await me.post('/movies').send(movie({ movie_id: id, title: `F${id}`, rating: 8 })).expect(201);
  const crew = (id, name) => ({ credits: { crew: [{ id, name, job: 'Director' }, { id: 99, name: 'Editor', job: 'Editor' }] } });
  ctx.tmdb = (path) => path === `/movie/${ids[0]}` ? crew(1, 'Once') : crew(2, 'Twice');
  const mine = (await me.get('/home/directors').expect(200)).body;
  assert.deepEqual(mine.map(d => [d.name, d.known_for.length]), [['Twice', 2], ['Once', 1]]);

  ctx.tmdb = (path, { query }) => ({ results: [
    { id: 7, name: `${query} Jr`, known_for_department: 'Directing', known_for: [] },
    { id: 8, name: query, known_for_department: 'Acting', known_for: [{ title: 'X', original_language: 'kn' }] }
  ] });
  const kannada = (await me.get('/home/directors?lang=kn').expect(200)).body;
  assert.equal(kannada[0].name, 'Prashanth Neel');
  await me.get('/home/directors?lang=constructor').expect(200);
});

test('people search puts the right job and the focus languages first', async () => {
  const me = await login();
  const person = (id, dept, lang) => ({ id, name: `P${id}`, known_for_department: dept, known_for: [{ title: 'T', original_language: lang }] });
  ctx.tmdb = () => ({ results: [person(1, 'Acting', 'ja'), person(2, 'Directing', 'fr'), person(3, 'Directing', 'ml'), person(4, 'Acting', 'ta')] });
  const ids = async (role) => (await me.get(`/tmdb/people?q=x&role=${role}`).expect(200)).body.map(p => p.person_id);
  assert.deepEqual(await ids('director'), [3, 2, 4, 1]);
  assert.deepEqual(await ids('actor'), [4, 1, 3, 2]);
});

test('a person page has every film once, without talk show appearances', async () => {
  const me = await login();
  const film = { ...raw({ release_date: '2013-12-19', vote_count: 900 }), media_type: 'movie' };
  ctx.tmdb = (path) => {
    if (path === '/person/404') throw Object.assign(new Error('nope'), { response: { status: 404 } });
    return { id: 5, name: 'Actor Director', profile_path: '/a.jpg', combined_credits: {
      cast: [{ ...film, character: 'Georgekutty' }, { ...film, character: 'Again' }, { ...raw({ genre_ids: [10767] }), media_type: 'tv' }],
      crew: [{ ...film, job: 'Director' }, { ...raw(), media_type: 'movie', job: 'Producer' }]
    } };
  };
  const { body } = await me.get('/tmdb/person/5').expect(200);
  assert.deepEqual(body.acted.map(m => [m.movie_id, m.role, m.release_year]), [[film.id, 'Georgekutty', '2013']]);
  assert.deepEqual(body.directed.map(m => m.movie_id), [film.id]);
  await me.get('/tmdb/person/404').expect(404);
  await me.get('/tmdb/person/abc').expect(400);
});
