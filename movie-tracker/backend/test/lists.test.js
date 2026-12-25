const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ctx, setup, login, anon, movie } = require('./helpers');
const List = require('../models/List');

setup();

const item = (movie_id, fields = {}) => ({ media_type: 'movie', movie_id, title: `T${movie_id}`, release_year: '2020', genres: ['Drama'], ...fields });
const create = async (me, body) => (await me.post('/lists').send(body).expect(201)).body;

test('make a list, add titles once each, newest first, and take them out again', async () => {
  const me = await login();
  const list = await create(me, { name: '  Best thrillers ', item: item(1, { evil: 1, userId: 'x' }) });
  assert.equal(list.name, 'Best thrillers');
  assert.equal(list.isPublic, false);
  const add = (body) => me.post(`/lists/${list._id}/items`).send(body);
  await add(item(2)).expect(200);
  await Promise.all([add(item(3)), add(item(3)), add(item(3, { media_type: 'tv' }))]);
  const { body } = await me.get(`/lists/${list._id}`).expect(200);
  assert.deepEqual([...body.keys].sort(), ['movie:1', 'movie:2', 'movie:3', 'tv:3']);
  assert.equal(body.items.at(-1).title, 'T1');
  assert.equal('evil' in body.items.at(-1), false);
  const after = (await me.del(`/lists/${list._id}/items/movie/3`).expect(200)).body;
  assert.deepEqual([...after.keys].sort(), ['movie:1', 'movie:2', 'tv:3']);
  assert.equal((await me.get('/lists').expect(200)).body[0].count, 3);
  await me.del(`/lists/${list._id}`).expect(200);
  await me.get(`/lists/${list._id}`).expect(404);
});

test('refuses bad input', async () => {
  const me = await login();
  await me.post('/lists').send({ name: '   ' }).expect(400);
  await me.post('/lists').send({ name: 'x'.repeat(81) }).expect(400);
  const { _id } = await create(me, { name: 'A' });
  for (const bad of [{}, item(-1), item(1, { poster_url: 'https://evil.test/x.png' }), item({ $gt: 0 }), item(1, { media_type: 'person' })]) {
    await me.post(`/lists/${_id}/items`).send(bad).expect(400);
  }
  await me.put(`/lists/${_id}`).send({ name: '' }).expect(400);
  await me.get('/lists/nonsense').expect(400);
});

test('a full list says so', async () => {
  const me = await login();
  const { _id } = await create(me, { name: 'Full' });
  await List.updateOne({ _id }, { items: Array.from({ length: 500 }, (_, i) => item(i + 1)) });
  const { body } = await me.post(`/lists/${_id}/items`).send(item(9999)).expect(400);
  assert.match(body.error, /500/);
  await me.post(`/lists/${_id}/items`).send(item(5)).expect(200); // already in there
});

test('nobody else can see or change a list', async () => {
  const [me, other] = [await login(), await login()];
  const { _id, shareId } = await create(me, { name: 'Mine', item: item(1) });
  await other.get(`/lists/${_id}`).expect(404);
  await other.put(`/lists/${_id}`).send({ name: 'Stolen' }).expect(404);
  await other.post(`/lists/${_id}/items`).send(item(2)).expect(404);
  await other.del(`/lists/${_id}/items/movie/1`).expect(404);
  await other.del(`/lists/${_id}`).expect(404);
  await anon('get', '/api/lists').expect(401);
  await anon('get', `/api/public/list/${shareId}`).expect(404);
});

test('a shared list is public until sharing is turned off, and hides a private owner', async () => {
  const me = await login({ displayName: 'Jaith' });
  const { _id, shareId } = await create(me, { name: 'Shared', item: item(1) });
  await me.put(`/lists/${_id}`).send({ isPublic: true, shareId: 'guess', userId: 'x' }).expect(200);
  const open = () => anon('get', `/api/public/list/${shareId}`);
  const { body } = await open().expect(200);
  assert.equal(body.by.displayName, 'Jaith');
  assert.deepEqual(Object.keys(body).sort(), ['by', 'description', 'items', 'name']);
  await me.post('/auth/profile').send({ isPrivate: true }).expect(200);
  assert.equal((await open().expect(200)).body.by, null);
  await me.put(`/lists/${_id}`).send({ isPublic: false }).expect(200);
  await open().expect(404);
  await me.del('/auth/account').expect(200);
  assert.equal(await List.countDocuments({}), 0);
});

test('year in review counts the user\'s own calendar year', async () => {
  const me = await login();
  const add = (date_watched, fields) => me.post('/movies').send(movie({ date_watched, genres: ['Drama'], original_language: 'ml', ...fields })).expect(201);
  await add('2025-12-31T19:00:00Z', { title: 'New Year film', rating: 9 }); // 00:30 on Jan 1st in India
  await add('2026-05-10T10:00:00Z', { rating: 6, genres: ['Drama', 'Crime'] });
  await add('2026-05-11T10:00:00Z', { media_type: 'tv', original_language: 'en' });
  await add('2025-03-01T10:00:00Z', { rating: 10 });
  await add(null, { rating: 10 });
  const { body } = await me.get('/movies/year/2026?tz=%2B05:30').expect(200);
  assert.deepEqual([body.total, body.films, body.shows, body.lastYear, body.avgRating], [3, 2, 1, 1, '7.5']);
  assert.equal(body.best[0].title, 'New Year film');
  assert.deepEqual([body.months[0].count, body.months[4].count, body.months.length], [1, 2, 12]);
  assert.deepEqual(body.genres, [{ name: 'Drama', count: 3 }, { name: 'Crime', count: 1 }]);
  assert.equal((await me.get('/movies/year/2026').expect(200)).body.total, 2);
  await me.get('/movies/year/26').expect(400);

  const crew = [{ id: 7, name: 'Jeethu Joseph', job: 'Director' }];
  ctx.tmdb = (path) => path.startsWith('/tv') ? { created_by: [{ id: 7, name: 'Jeethu Joseph' }], runtime: null, credits: { cast: [{ id: 9, name: 'Mohanlal' }] } }
    : { runtime: 150, credits: { crew, cast: [{ id: 9, name: 'Mohanlal' }, { id: Math.random(), name: 'Once' }] } };
  const people = (await me.get('/movies/year/2026/people?tz=%2B05:30').expect(200)).body;
  assert.equal(people.hours, 5);
  assert.deepEqual(people.directors.map(p => [p.name, p.count]), [['Jeethu Joseph', 2]]);
  assert.deepEqual(people.actors.map(p => [p.name, p.count]), [['Mohanlal', 3]]);
});
