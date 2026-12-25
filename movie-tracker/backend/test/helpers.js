// Runs the real app against a throwaway in-memory MongoDB, with TMDB replaced by a fake
Object.assign(process.env, {
  SESSION_SECRET: 'test-secret-test-secret-test-secret',
  GOOGLE_CLIENT_ID: 'test-id',
  GOOGLE_CLIENT_SECRET: 'test-google-secret',
  TMDB_API_KEY: 'test-key',
  FRONTEND_URL: 'http://app.test',
  BACKEND_URL: 'http://app.test'
});

const { mock, before, after, beforeEach } = require('node:test');
const crypto = require('node:crypto');
const axios = require('axios');
const mongoose = require('mongoose');
const request = require('supertest');
const session = require('express-session');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { createApp } = require('../app');
const User = require('../models/User');

const ctx = { tmdb: () => ({ results: [] }) };

mock.method(axios, 'get', async (url, options) => ({
  data: await ctx.tmdb(url.replace('https://api.themoviedb.org/3', ''), options.params)
}));

function setup() {
  let mongo;
  before(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    await Promise.all(Object.values(mongoose.models).map(m => m.init()));
    ctx.store = new session.MemoryStore();
    ctx.app = createApp({ sessionStore: ctx.store });
  });
  beforeEach(async () => {
    for (const c of await mongoose.connection.db.collections()) await c.deleteMany({});
    ctx.tmdb = () => ({ results: [] });
  });
  after(async () => {
    await mongoose.disconnect();
    await mongo.stop();
  });
}

let counter = 0;

// Creates a user plus a signed session cookie, as if they had come back from Google
async function login(fields = {}) {
  const n = ++counter;
  const user = await User.create({
    googleId: `g${n}`, email: `u${n}@example.com`, username: `user_${n}`, displayName: `User ${n}`,
    profileComplete: true, ...fields
  });
  const sid = `sid${n}`;
  ctx.store.sessions[sid] = JSON.stringify({ cookie: {}, passport: { user: String(user._id) } });
  const signature = crypto.createHmac('sha256', process.env.SESSION_SECRET).update(sid).digest('base64').replace(/=+$/, '');
  const cookie = `connect.sid=${encodeURIComponent(`s:${sid}.${signature}`)}`;
  const call = (method) => (url) => request(ctx.app)[method](`/api${url}`).set('Cookie', cookie);
  return { user, cookie, get: call('get'), post: call('post'), put: call('put'), del: call('delete') };
}

const anon = (method, url) => request(ctx.app)[method](url);

let movieId = 0;
const movie = (fields = {}) => ({ movie_id: ++movieId, media_type: 'movie', title: `Movie ${movieId}`, status: 'watched', ...fields });

module.exports = { ctx, setup, login, anon, movie };
