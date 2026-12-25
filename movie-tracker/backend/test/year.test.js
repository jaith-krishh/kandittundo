const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ctx, setup, login, movie } = require('./helpers');

setup();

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
  assert.equal(body.ownOrder, false);
  assert.equal((await me.get('/movies/year/2026').expect(200)).body.total, 2);

  // The user's own order goes before the ratings, and the rest is filled up with the highest rated
  const unrated = (await me.get('/movies/ranking?tz=%2B05:30')).body.find(m => m.media_type === 'tv');
  await me.put('/movies/ranking?tz=%2B05:30').send({ year: 2026, ids: [unrated._id] }).expect(200);
  const own = (await me.get('/movies/year/2026?tz=%2B05:30').expect(200)).body;
  assert.equal(own.ownOrder, true);
  assert.deepEqual(own.best.map(m => m.rating ?? null), [null, 9, 6]);
  await me.get('/movies/year/26').expect(400);

  const crew = [{ id: 7, name: 'Jeethu Joseph', job: 'Director' }];
  ctx.tmdb = (path) => path.startsWith('/tv') ? { created_by: [{ id: 7, name: 'Jeethu Joseph' }], runtime: null, credits: { cast: [{ id: 9, name: 'Mohanlal' }] } }
    : { runtime: 150, credits: { crew, cast: [{ id: 9, name: 'Mohanlal' }, { id: Math.random(), name: 'Once' }] } };
  const people = (await me.get('/movies/year/2026/people?tz=%2B05:30').expect(200)).body;
  assert.equal(people.hours, 5);
  assert.deepEqual(people.directors.map(p => [p.name, p.count]), [['Jeethu Joseph', 2]]);
  assert.deepEqual(people.actors.map(p => [p.name, p.count]), [['Mohanlal', 3]]);
});
