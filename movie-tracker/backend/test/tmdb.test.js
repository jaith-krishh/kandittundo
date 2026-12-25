const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ctx, setup, login } = require('./helpers');

setup();

const film = { id: 1, media_type: 'movie', title: 'Kumbalangi Nights', original_language: 'ml', genre_ids: [18, 878], release_date: '2019-02-07', vote_average: 8.04 };

test('search maps TMDB results and asks TMDB only once for the same query', async () => {
  const me = await login();
  let calls = 0;
  ctx.tmdb = (path, params) => {
    calls++;
    assert.equal(path, '/search/multi');
    assert.equal(params.api_key, 'test-key');
    return { results: [film, { id: 2, media_type: 'person', name: 'Someone' }] };
  };
  const { body } = await me.get('/tmdb/search?q=kumbalangi').expect(200);
  assert.equal(body.length, 1);
  assert.deepEqual(body[0].genres, ['Drama', 'Sci-Fi']);
  assert.equal(body[0].tmdb_rating, 8);
  await me.get('/tmdb/search?q=KUMBALANGI').expect(200);
  assert.equal(calls, 1);
});

test('"where to watch" follows the user\'s country and never shows another one\'s services', async () => {
  const me = await login();
  ctx.tmdb = () => ({ results: {
    IN: { flatrate: [{ provider_id: 1, provider_name: 'Hotstar', logo_path: '/h.png' }] },
    US: { flatrate: [{ provider_id: 2, provider_name: 'Hulu' }] }
  } });
  const names = async () => {
    const { body } = await me.get('/tmdb/providers/movie/77').expect(200);
    return [body.country, ...body.providers.map(p => p.provider_name)];
  };
  assert.deepEqual(await names(), ['IN', 'Hotstar']);
  await me.post('/auth/profile').send({ country: 'US' }).expect(200);
  assert.deepEqual(await names(), ['US', 'Hulu']);
  await me.post('/auth/profile').send({ country: 'GB' }).expect(200);
  assert.deepEqual(await names(), ['GB']);
  await me.post('/auth/profile').send({ country: 'usa' }).expect(400);
});

test('one-letter searches work, with exact titles first and no duplicates', async () => {
  const me = await login();
  const paths = [];
  ctx.tmdb = (path, { page }) => {
    paths.push(`${path}:${page}`);
    if (path === '/search/tv') return { results: [{ id: 1, name: 'M', popularity: 2 }] };
    return { results: page === 1
      ? [{ id: 1, title: 'M3GAN', popularity: 90 }, { id: 2, title: 'M', popularity: 5 }]
      : [{ id: 1, title: 'M3GAN', popularity: 90 }, { id: 3, title: 'm', popularity: 9 }] };
  };
  const { body } = await me.get('/tmdb/search?q=M').expect(200);
  assert.deepEqual(body.map(m => `${m.media_type}${m.movie_id}`), ['movie3', 'movie2', 'tv1', 'movie1']);
  assert.deepEqual(paths.sort(), ['/search/movie:1', '/search/movie:2', '/search/tv:1']);
  assert.deepEqual((await me.get('/tmdb/search?q=%20').expect(200)).body, []);
});

test('only known types and numeric ids reach the TMDB URL', async () => {
  const me = await login();
  await me.get('/tmdb/details/person/1').expect(400);
  await me.get('/tmdb/details/movie/..%2F..%2Faccount').expect(400);
});

test('random pick rejects genres TMDB does not have, including built-in property names', async () => {
  const me = await login();
  ctx.tmdb = () => ({ results: [film], total_pages: 1 });
  assert.equal((await me.get('/random?genres=Drama').expect(200)).body.title, film.title);
  await me.get('/random?genres=constructor').expect(400);
  await me.get('/random?genres=Horror&mediaType=tv').expect(400);
});

test('import lookup keeps the order, survives odd rows and caps the request size', async () => {
  const me = await login();
  ctx.tmdb = (path, params) => ({ results: params.query === film.title && path === '/search/movie' ? [film] : [] });
  const { body } = await me.post('/import/lookup')
    .send({ items: [{ title: film.title, year: 2019 }, { title: { toString: 'x' } }, null, 'Nothing'] }).expect(200);
  assert.deepEqual(body.map(r => r.status), ['resolved', 'unmatched', 'unmatched', 'unmatched']);
  await me.post('/import/lookup').send({ items: Array(11).fill('x') }).expect(400);
});
