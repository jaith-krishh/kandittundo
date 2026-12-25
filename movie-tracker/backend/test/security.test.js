const { test, mock } = require('node:test');
const assert = require('node:assert/strict');
const passport = require('passport');
const { setup, login, anon, movie } = require('./helpers');
const { stripOperators } = require('../middleware/security');
const { sendError } = require('../lib/http');

setup();

test('every private route needs a signed-in user', async () => {
  for (const [method, url] of [
    ['get', '/movies'], ['get', '/movies/index'], ['get', '/movies/ranking'], ['put', '/movies/ranking'],
    ['get', '/movies/stats/summary'], ['post', '/movies'], ['post', '/movies/bulk'], ['put', '/movies/1'], ['delete', '/movies/1'],
    ['get', '/tmdb/search?q=test'], ['get', '/tmdb/details/movie/1'], ['get', '/random'], ['post', '/import/lookup'],
    ['get', '/auth/me'], ['post', '/auth/setup'], ['post', '/auth/profile'], ['delete', '/auth/account'],
    ['get', '/auth/check-username/someone']
  ]) {
    await anon(method, `/api${url}`).expect(401);
  }
});

test('refuses writes that come from another website', async () => {
  const me = await login();
  const from = (origin) => me.post('/movies').set('Origin', origin).send(movie());
  await from('https://evil.test').expect(403);
  await from('null').expect(403);
  await from('http://app.test').expect(201);
  await me.post('/movies').send(movie()).expect(201); // no Origin: not a browser, so no CSRF
});

test('only redirects www for our own host', async () => {
  await anon('get', '/watched?a=1').set('Host', 'www.app.test').expect(301).expect('Location', 'http://app.test/watched?a=1');
  const res = await anon('get', '/api/health').set('Host', 'www.evil.test');
  assert.equal(res.headers.location, undefined);
});

test('strips MongoDB operators at any depth', async () => {
  const dirty = JSON.parse('{"a":{"$gt":1,"ok":[{"$where":"x","b":2}]},"x.y":1,"__proto__":{"p":1},"d":null}');
  assert.deepEqual(stripOperators(dirty), { a: { ok: [{ b: 2 }] }, d: null });
  const me = await login();
  await me.post('/auth/setup').send({ username: { $ne: null }, displayName: 'x' }).expect(400);
  await me.get('/movies?status[$ne]=x').expect(200);
});

test('scripts may only come from our own site', async () => {
  const { headers } = await anon('get', '/api/health');
  assert.match(headers['content-security-policy'], /script-src 'self';/);
  assert.match(headers['content-security-policy'], /frame-ancestors 'none'/);
  assert.equal(headers['x-powered-by'], undefined);
});

test('bad requests get a 4xx, not a 500', async () => {
  await anon('post', '/api/auth/setup').set('Content-Type', 'application/json').send('{bad').expect(400);
  await anon('post', '/api/auth/setup').send({ a: 'x'.repeat(1100000) }).expect(413);
  await anon('get', '/api/public/user/%E0%A4%A').expect(400);
  await anon('get', '/api/nope').expect(404);
});

test('server logs never contain the TMDB API key', () => {
  const log = mock.method(console, 'error', () => {});
  const err = Object.assign(new Error('Request failed'), { config: { params: { api_key: 'test-key' } } });
  sendError({ status: () => ({ json() {} }) }, err, 'x');
  log.mock.restore();
  assert.ok(!JSON.stringify(log.mock.calls[0].arguments).includes('test-key'));
});

test('Google login checks the state value and issues a new session id', async () => {
  const strategy = passport._strategy('google');
  mock.method(strategy._oauth2, 'getOAuthAccessToken', (code, params, done) => done(null, 'token', null, {}));
  mock.method(strategy, 'userProfile', (token, done) => done(null, { id: 'new-google-user', emails: [{ value: 'n@example.com' }], displayName: 'New' }));

  const start = await anon('get', '/api/auth/google').expect(302);
  const state = new URL(start.headers.location).searchParams.get('state');
  const before = start.headers['set-cookie'][0].split(';')[0];
  assert.ok(state);
  assert.match(start.headers['set-cookie'][0], /HttpOnly; SameSite=Lax/);

  await anon('get', '/api/auth/google/callback?code=c&state=wrong').set('Cookie', before)
    .expect(302).expect('Location', 'http://app.test/');

  const again = await anon('get', '/api/auth/google').set('Cookie', before);
  const goodState = new URL(again.headers.location).searchParams.get('state');
  const done = await anon('get', `/api/auth/google/callback?code=c&state=${encodeURIComponent(goodState)}`).set('Cookie', before)
    .expect(302).expect('Location', 'http://app.test/?setup=1');
  const cookie = done.headers['set-cookie'][0].split(';')[0];
  assert.notEqual(cookie, before);
  await anon('get', '/api/auth/me').set('Cookie', cookie).expect(200);
  await anon('get', '/api/auth/me').set('Cookie', before).expect(401);
});

test('logging out ends the session on the server too', async () => {
  const me = await login();
  await me.get('/auth/me').expect(200);
  await me.post('/auth/logout').expect(200);
  await me.get('/auth/me').expect(401);
});
