import 'dotenv/config';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.JWT_SECRET = 'test-secret-that-is-at-least-32-characters';
const { app } = await import('../src/app.js');
const { findByMcpToken } = await import('../src/modules/auth/auth.service.js');

let server, base;
before(async () => {
  await mongoose.connect(process.env.MONGO_URI, { dbName: 'twiggy_test' });
  await mongoose.connection.dropDatabase();
  await mongoose.syncIndexes();
  server = app.listen(0);
  base = `http://localhost:${server.address().port}/api`;
});
after(async () => {
  server.close();
  await mongoose.disconnect();
});

const post = (path, body, cookie) =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }) },
    body: JSON.stringify(body || {}),
  });
const cookieOf = (res) => res.headers.get('set-cookie').split(';')[0];
const user = { email: 'a@b.com', password: 'password123', diet: 'veg', city: 'Pune' };

test('register, me, duplicate and wrong password', async () => {
  const res = await post('/auth/register', user);
  assert.equal(res.status, 201);
  const { accessToken } = await res.json();
  const me = await fetch(`${base}/auth/me`, { headers: { Authorization: `Bearer ${accessToken}` } });
  assert.equal(me.status, 200);
  assert.equal((await post('/auth/register', user)).status, 409);
  assert.equal((await post('/auth/login', { ...user, password: 'nope' })).status, 401);
});

test('refresh rotates, and reuse ends the session', async () => {
  const first = cookieOf(await post('/auth/login', user));
  const res = await post('/auth/refresh', {}, first);
  assert.equal(res.status, 200);
  const second = cookieOf(res);
  assert.equal((await post('/auth/refresh', {}, first)).status, 401);
  assert.equal((await post('/auth/refresh', {}, second)).status, 401);
});

test('logout ends the session', async () => {
  const c = cookieOf(await post('/auth/login', user));
  assert.equal((await post('/auth/logout', {}, c)).status, 204);
  assert.equal((await post('/auth/refresh', {}, c)).status, 401);
});

test('eval token creates a fresh user with the profile', async () => {
  const { token } = await (await post('/eval/token', { diet: 'jain', city: 'Delhi', allergens: ['soy'], budget: 300 })).json();
  const u = await findByMcpToken(token);
  assert.equal(u.diet, 'jain');
  assert.equal(u.budget, 300);
});
