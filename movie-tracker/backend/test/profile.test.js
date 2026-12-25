const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { setup, login, anon, movie } = require('./helpers');
const { runMigrations } = require('../lib/migrations');
const Avatar = require('../models/Avatar');
const Movie = require('../models/Movie');
const User = require('../models/User');

setup();

const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
const PNG = `data:image/png;base64,${bytes.toString('base64')}`;

test('setup saves the profile, and usernames are unique whatever their case', async () => {
  const me = await login({ username: undefined, profileComplete: false });
  await login({ username: 'Alice' });
  assert.equal((await me.get('/auth/check-username/aLICE')).body.available, false);
  await me.post('/auth/setup').send({ username: 'alice', displayName: 'A' }).expect(409);
  const { body } = await me.post('/auth/setup').send({ username: 'newbie', displayName: ' New ', avatar: PNG }).expect(200);
  assert.equal(body.displayName, 'New');
  assert.equal(body.profileComplete, true);
  assert.equal(body.email, me.user.email);
  assert.match(body.avatar, /^\/public\/avatar\/newbie\?v=\d+$/);
});

test('the username lookup uses an index', async () => {
  const plan = await User.find({ username: 'x' }).collation({ locale: 'en', strength: 2 }).explain('queryPlanner');
  assert.match(JSON.stringify(plan), /username_ci/);
});

test('avatars are served as images, and hidden when the profile is private', async () => {
  const me = await login();
  const { body } = await me.post('/auth/profile').send({ avatar: PNG }).expect(200);
  const res = await anon('get', `/api${body.avatar}`).expect(200).expect('Content-Type', 'image/png').expect('X-Content-Type-Options', 'nosniff');
  assert.deepEqual(res.body, bytes);

  await me.post('/auth/profile').send({ isPrivate: true }).expect(200);
  await anon('get', `/api${body.avatar}`).expect(404);
  await me.get(body.avatar).expect(200);

  await me.post('/auth/profile').send({ avatar: null }).expect(200);
  await me.get(body.avatar).expect(404);
});

test('refuses pictures that are not plain images', async () => {
  const me = await login();
  for (const avatar of ['data:image/svg+xml;base64,AAAA', 'https://evil.test/a.png', 'data:text/html;base64,AAAA', 5,
    `data:image/png;base64,${'A'.repeat(210000)}`]) {
    await me.post('/auth/profile').send({ avatar }).expect(400);
  }
});

test('private profiles reveal only the username', async () => {
  const me = await login({ isPrivate: true, displayName: 'Secret Name' });
  await me.post('/movies').send(movie({ rating: 9 }));
  const { body } = await anon('get', `/api/public/user/${me.user.username.toUpperCase()}`).expect(200);
  assert.deepEqual(body, { profile: { username: me.user.username }, isPrivate: true });
});

test('public profiles never include the email address', async () => {
  const me = await login();
  await me.post('/movies').send(movie({ rating: 9, genres: ['Drama'], remarks: 'private note' }));
  const { body, text } = await anon('get', `/api/public/user/${me.user.username}`).expect(200);
  assert.equal(body.stats.topGenre, 'Drama');
  assert.equal(body.topMovies.length, 1);
  assert.ok(!text.includes('@example.com'));
  assert.ok(!text.includes('private note'));
});

test('deleting an account removes everything that belongs to it', async () => {
  const me = await login();
  await me.post('/auth/profile').send({ avatar: PNG });
  await me.post('/movies').send(movie());
  await me.del('/auth/account').expect(200);
  assert.deepEqual(await Promise.all([User, Movie, Avatar].map(m => m.countDocuments())), [0, 0, 0]);
  await me.get('/auth/me').expect(401);
});

test('the migration moves old text avatars out of the user record, once', async () => {
  const me = await login();
  const odd = await login();
  const users = mongoose.connection.collection('users');
  await users.updateOne({ _id: me.user._id }, { $set: { avatar: PNG }, $unset: { avatarUpdatedAt: '' } });
  await users.updateOne({ _id: odd.user._id }, { $set: { avatar: 'https://old.test/a.png' } });
  await runMigrations();
  await runMigrations();

  const raw = await users.findOne({ _id: me.user._id });
  assert.equal(raw.avatar, undefined);
  assert.ok(bytes.equals((await Avatar.findOne({ userId: me.user._id })).data));
  const { body } = await me.get('/auth/me').expect(200);
  await anon('get', `/api${body.avatar}`).expect(200);
  // Unknown formats are left alone rather than destroyed
  assert.equal((await users.findOne({ _id: odd.user._id })).avatar, 'https://old.test/a.png');
});
