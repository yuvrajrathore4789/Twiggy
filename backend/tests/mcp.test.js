import 'dotenv/config';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { seed } from '../scripts/seed.js';

process.env.JWT_SECRET ||= 'test-secret-that-is-at-least-32-characters';
const { app } = await import('../src/app.js');

let server, base, client;
before(async () => {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
  await mongoose.connect(uri, { dbName: 'twiggy_test_mcp' });
  await mongoose.connection.dropDatabase();
  await mongoose.syncIndexes();
  await seed();
  server = app.listen(0);
  base = `http://localhost:${server.address().port}`;

  const res = await fetch(`${base}/api/eval/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ diet: 'veg', city: 'Bengaluru', allergens: ['dairy'] }),
  });
  const { token } = await res.json();
  client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(`${base}/mcp`), {
      requestInit: { headers: { Authorization: `Bearer ${token}` } },
    })
  );
});
after(async () => {
  await client?.close();
  server?.close();
  await mongoose.disconnect();
});

const call = (name, args = {}) => client.callTool({ name, arguments: args });

test('MCP needs a token', async () => {
  assert.equal((await fetch(`${base}/mcp`, { method: 'POST' })).status, 401);
});

test('lists the 8 tools with input and output schemas', async () => {
  const { tools } = await client.listTools();
  assert.equal(tools.length, 8);
  assert.ok(tools.every((t) => t.inputSchema && t.outputSchema));
});

test('menu is safe, blocked dishes are refused, fake confirmations fail', async () => {
  const menu = await call('get_menu', { restaurantId: 'R001' });
  assert.ok(menu.structuredContent.dishes.every((d) => !d.allergens.includes('dairy')));
  assert.equal((await call('view_cart')).structuredContent.total, 0);

  const nonveg = await call('add_to_cart', { dishId: 'D0002' });
  assert.equal(nonveg.isError, true);
  assert.match(nonveg.content[0].text, /Cannot add/);

  const fake = await call('place_order', { confirmationId: '0'.repeat(24) });
  assert.match(fake.content[0].text, /invalid or expired/);
});