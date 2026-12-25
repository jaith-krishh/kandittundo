const { test, mock } = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');
const { keepAwake } = require('../lib/keepAwake');

test('pings its own public address before Render\'s 15 minutes are up, and only on Render', (t) => {
  t.mock.method(console, 'log', () => {});
  const calls = [];
  t.mock.method(axios, 'get', async (url) => { calls.push(url); });
  mock.timers.enable({ apis: ['setInterval'] });
  t.after(() => { mock.timers.reset(); delete process.env.RENDER_EXTERNAL_URL; delete process.env.KEEP_AWAKE; });

  assert.equal(keepAwake(), null);
  process.env.RENDER_EXTERNAL_URL = 'https://app.test';
  process.env.KEEP_AWAKE = 'off';
  assert.equal(keepAwake(), null);
  delete process.env.KEEP_AWAKE;
  keepAwake();
  mock.timers.tick(30 * 60 * 1000);
  assert.deepEqual(calls, Array(3).fill('https://app.test/api/health'));
});
