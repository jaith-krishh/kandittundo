const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { ctx, setup, login } = require('./helpers');
const Rating = require('../models/Rating');

setup();

const OMDB = 'https://www.omdbapi.com/';
let id = 80000; // titles are cached between tests, so never reuse an id
let asked, reply;

beforeEach(() => {
  process.env.OMDB_API_KEY = 'omdb-key';
  asked = [];
  reply = () => ({ Response: 'True', imdbRating: '8.3' });
  ctx.tmdb = (path, params) => {
    if (path === OMDB) { asked.push(params.i); assert.equal(params.apikey, 'omdb-key'); return reply(); }
    if (path.startsWith('/discover')) return { results: params.with_original_language === 'ml' ? ctx.newFilms || [] : [] };
    return { vote_average: 7.61, external_ids: { imdb_id: `tt${path.split('/')[2]}` } };
  };
});
afterEach(() => { delete process.env.OMDB_API_KEY; });

const details = async (me, movieId) => (await me.get(`/tmdb/details/movie/${movieId}`).expect(200)).body;
const age = (movieId, days) => Rating.updateOne({ movie_id: movieId }, { checkedAt: new Date(Date.now() - days * 864e5) });

test('without a key nothing is asked and no rating is claimed', async () => {
  delete process.env.OMDB_API_KEY;
  const body = await details(await login(), ++id);
  assert.equal('imdb_rating' in body, false);
  assert.deepEqual(asked, []);
});

test('the IMDb score is looked up once a week, and "no score" once a day', async () => {
  const me = await login();
  const [film, unrated] = [++id, ++id];
  assert.equal((await details(me, film)).imdb_rating, 8.3);
  assert.equal((await details(await login(), film)).imdb_rating, 8.3);
  assert.deepEqual(asked, [`tt${film}`]);
  await age(film, 8);
  reply = () => ({ Response: 'True', imdbRating: '8.4' });
  assert.equal((await details(me, film)).imdb_rating, 8.4);

  reply = () => ({ Response: 'True', imdbRating: 'N/A' });
  assert.equal((await details(me, unrated)).imdb_rating, null);
  await age(unrated, 2);
  reply = () => ({ Response: 'True', imdbRating: '6.1' });
  assert.equal((await details(me, unrated)).imdb_rating, 6.1);
});

test('home rows show known scores and fetch the others in the background', async () => {
  const me = await login();
  ctx.newFilms = [1, 2].map(() => ({ id: ++id, title: 'New', poster_path: '/p.jpg', genre_ids: [], original_language: 'ml', vote_average: 5 }));
  const scores = async () => (await me.get('/home/new-movies').expect(200)).body.map(m => m.imdb_rating);
  assert.deepEqual(await scores(), [null, null]);
  for (let i = 0; i < 100 && await Rating.countDocuments() < 2; i++) await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(await scores(), [8.3, 8.3]);
  assert.equal(asked.length, 2);
});

// Last: it pauses lookups for an hour
test('at the daily limit it keeps older scores and stops asking', async (t) => {
  t.mock.method(console, 'error', () => {});
  const me = await login();
  const film = ++id;
  await details(me, film);
  await age(film, 30);
  reply = () => { throw Object.assign(new Error('401'), { response: { status: 401, data: { Error: 'Request limit reached!' } } }); };
  assert.equal((await details(me, film)).imdb_rating, 8.3);
  assert.equal(asked.length, 2);
  assert.equal('imdb_rating' in await details(me, ++id), false);
  assert.equal(asked.length, 2);
});
