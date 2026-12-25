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

});

test('top directors and actors come from new films of the year, without the month many old films were added in', async () => {
  const me = await login();
  const films = {};
  const add = async (title, date_watched, release_year, people, fields) => {
    const { body } = await me.post('/movies').send(movie({ title, date_watched, release_year, ...fields })).expect(201);
    films[body.movie_id] = people;
    return body;
  };
  await add('Old film', '2026-05-01T10:00:00Z', '2010', ['Old Director', 'Old Actor']);
  await add('Added in March', '2026-03-05T10:00:00Z', '2026', ['March Director', 'March Actor']);
  await add('Show', '2026-06-01T10:00:00Z', '2026', ['Creator', 'Show Actor'], { media_type: 'tv' });
  await add('High rating', '2026-06-01T10:00:00Z', '2026', ['Rated Director', 'Lead'], { rating: 9 });
  const favourite = await add('Favourite', '2026-07-01T10:00:00Z', '2026', ['Favourite Director', 'Lead'], { rating: 7 });
  await me.put('/movies/ranking').send({ year: 2026, ids: [favourite._id] }).expect(200);
  const id = (name) => [...name].reduce((n, c) => n * 7 + c.charCodeAt(0), 0) % 1e6;
  ctx.tmdb = (path) => {
    if (path.startsWith('/tv')) return {};
    const [director, actor] = films[path.split('/')[2]];
    return { runtime: 120, credits: { crew: [{ id: id(director), name: director, job: 'Director' }], cast: [{ id: id(actor), name: actor }] } };
  };
  const { body } = await me.get('/movies/year/2026/people').expect(200);
  assert.deepEqual(body.directors.map(p => [p.name, p.count]), [['Favourite Director', 1], ['Rated Director', 1]]);
  assert.deepEqual(body.actors.map(p => [p.name, p.count]), [['Lead', 2]]);
  assert.equal(body.hours, 6); // the three films outside March; nothing is known about the show
});

test('hours include the seasons of shows that were watched, also of shows not finished yet', async () => {
  const me = await login();
  const date_watched = '2026-05-01T10:00:00Z';
  const seasons = (...numbers) => numbers.map(season => ({ season, rating: null }));
  const add = (fields) => me.post('/movies').send(movie({ media_type: 'tv', date_watched, ...fields })).expect(201);
  const hours = async (year = 2026) => (await me.get(`/movies/year/${year}/people`).expect(200)).body.hours;
  let asked = 0;
  // Every season has 10 episodes of an hour, two of them not out yet; season 2 has no lengths
  ctx.tmdb = (path, params) => {
    if (path.startsWith('/movie')) return { runtime: 120 };
    asked++;
    const show = { episode_run_time: [30], seasons: [1, 2, 3].map(n => ({ season_number: n, air_date: '2020-01-01' })) };
    for (const [, n] of params.append_to_response.matchAll(/season\/(\d+)/g)) {
      show[`season/${n}`] = { episodes: Array.from({ length: 10 }, (_, i) => ({ air_date: i < 8 ? '2020-01-01' : '2999-01-01', runtime: n === '2' ? null : 60 })) };
    }
    return show;
  };
  await add({ media_type: 'movie' });
  assert.equal(await hours(), 2);
  await add({ season_ratings: seasons(1), status: 'watchlist', watch_status: 'ongoing' });
  assert.equal(await hours(), 10);
  await add({ season_ratings: seasons(1, 2), watch_status: 'dropped' }); // 8 + 4
  assert.equal(await hours(), 22);
  await add({}); // finished, nothing ticked: all three seasons, 8 + 4 + 8
  assert.equal(await hours(), 42);
  await add({ watch_status: 'dropped' });
  await add({ season_ratings: seasons(1), status: 'watchlist' });
  await add({ season_ratings: seasons(1), date_watched: '2025-05-01T10:00:00Z' });
  const before = asked;
  assert.equal(await hours(), 42);
  assert.equal(asked, before); // all remembered
  assert.equal(await hours(2025), 8);
  assert.equal((await me.get('/movies/year/2026').expect(200)).body.shows, 3); // ongoing isn't finished, so not counted
});

test('seasons really watched in an earlier year are left out of the hours of 2026', async () => {
  const me = await login();
  ctx.tmdb = (path, params) => {
    const show = { seasons: [1, 2, 3, 4, 5].map(n => ({ season_number: n, air_date: '2020-01-01' })) };
    // Season 1 takes 1 hour, season 2 takes 2...
    for (const [, n] of params.append_to_response.matchAll(/season\/(\d+)/g)) show[`season/${n}`] = { episodes: [{ air_date: '2020-01-01', runtime: n * 60 }] };
    return show;
  };
  const expected = { 100088: 14, 70523: 0, 1403: 0, 4607: 9, 48866: 9, 62286: 0, 1405: 0, 93405: 5, 124411: 5, 75006: 5, 93352: 5, 1402: 12, 999: 15 };
  let total = 0;
  for (const [id, hours] of Object.entries(expected)) {
    await me.post('/movies').send(movie({ movie_id: Number(id), media_type: 'tv', date_watched: '2026-05-01T10:00:00Z' })).expect(201);
    total += hours;
    assert.equal((await me.get('/movies/year/2026/people').expect(200)).body.hours, total, `show ${id}`);
  }
  // The last season is the last one watched
  const { body } = await me.get('/movies?q=&status=watched');
  const squidGame = body.movies.find(m => m.movie_id === 93405);
  await me.put(`/movies/${squidGame._id}`).send({ season_ratings: [{ season: 2 }, { season: 1 }] }).expect(200);
  assert.equal((await me.get('/movies/year/2026/people')).body.hours, total - 3);
  // Another year counts everything
  await me.put(`/movies/${squidGame._id}`).send({ date_watched: '2025-05-01T10:00:00Z' }).expect(200);
  assert.equal((await me.get('/movies/year/2025/people')).body.hours, 3);
});

test('films added in bulk in March 2026, and shows left out completely, are not in the total', async () => {
  const me = await login();
  const add = async (title, date_watched, fields) => (await me.post('/movies')
    .send(movie({ title, date_watched, genres: ['Drama'], original_language: 'en', ...fields })).expect(201)).body;
  await add('May', '2026-05-01T10:00:00Z', { rating: 6, genres: ['Crime'] });
  await add('March', '2026-03-10T10:00:00Z', { rating: 10 });
  const favourite = await add('March favourite', '2026-03-11T10:00:00Z', { rating: 9 });
  await add('March in India', '2026-02-28T20:00:00Z', { rating: 10 });
  await add('March show', '2026-03-12T10:00:00Z', { media_type: 'tv' });
  await add('Dark', '2026-06-12T10:00:00Z', { media_type: 'tv', movie_id: 70523 });
  await add('Last year', '2025-03-12T10:00:00Z');
  const review = async (year) => (await me.get(`/movies/year/${year}?tz=%2B05:30`).expect(200)).body;
  let body = await review(2026);
  assert.deepEqual([body.total, body.films, body.shows, body.lastYear, body.avgRating], [2, 1, 1, 1, '6.0']);
  assert.deepEqual(body.months.filter(m => m.count), [{ name: '2026-03', count: 1 }, { name: '2026-05', count: 1 }]);
  assert.deepEqual(body.genres, [{ name: 'Crime', count: 1 }, { name: 'Drama', count: 1 }]);
  assert.deepEqual(body.best.map(m => m.title), ['May']);
  // What the user ranked themselves stays in their top 10
  await me.put('/movies/ranking?tz=%2B05:30').send({ year: 2026, ids: [favourite._id] }).expect(200);
  body = await review(2026);
  assert.deepEqual(body.best.map(m => m.title), ['March favourite', 'May']);
  assert.equal(body.total, 2);
});
