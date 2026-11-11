'use strict';
// The app starts, reports health, and keeps every module behind sign-in.
// Uses an in-memory session store, so no database is needed.
process.env.SESSION_SECRET = 'test-secret-for-unit-tests-only';
process.env.NODE_ENV = 'test';

const assert = require('node:assert/strict');
const test = require('node:test');
const session = require('express-session');
const { createApp } = require('../app');
const { validatePassword, validateUserInput } = require('../users/service');

let server;
let base;

test.before(async () => {
  const app = createApp({ sessionStore: new session.MemoryStore() });
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await require('../db').pool.end();
});

test('health check', async () => {
  const res = await fetch(`${base}/api/health`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
});

test('signed-out requests are refused', async () => {
  for (const path of ['/api/studies', '/api/users', '/api/codebooks/1', '/api/datasets/study/1', '/api/units/1', '/api/codings/unit/1', '/api/exports/dataset/1/codings.csv?versionId=1']) {
    const res = await fetch(`${base}${path}`);
    assert.equal(res.status, 401, path);
  }
  const me = await fetch(`${base}/api/auth/me`);
  assert.deepEqual(await me.json(), { user: null });
});

test('unknown API paths are 404 JSON', async () => {
  const res = await fetch(`${base}/api/nope`);
  assert.equal(res.status, 404);
});

test('password and account rules', () => {
  assert.match(validatePassword('short'), /at least 10/);
  assert.equal(validatePassword('long enough password'), null);
  const { errors } = validateUserInput({ name: '', email: 'bad', role: 'owner' }, { requirePassword: true });
  assert.equal(errors.length, 4);
});
