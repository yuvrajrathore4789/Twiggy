// MCP and guardrail checks against any server: node scripts/check.js [baseUrl]
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';

const BASE = (process.argv[2] || 'http://localhost:4000').replace(/\/$/, '');
const clients = [];

async function connect(profile) {
  const res = await fetch(`${BASE}/api/eval/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ city: 'Bengaluru', diet: 'nonveg', allergens: [], budget: 500, ...profile }),
  });
  if (!res.ok) throw new Error(`token request failed: ${res.status} ${await res.text()}`);
  const { token } = await res.json();
  const client = new Client({ name: 'check', version: '1.0.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(`${BASE}/mcp`), {
      requestInit: { headers: { Authorization: `Bearer ${token}` } },
    })
  );
  clients.push(client);
  const call = (name, args = {}) => client.callTool({ name, arguments: args });
  return { client, call };
}

let failed = 0;
const check = (ok, label) => {
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`);
};

const any = await connect({});
check((await any.client.listTools()).tools.length >= 8, 'MCP connects and lists the tools');
check((await fetch(`${BASE}/mcp`, { method: 'POST' })).status === 401, 'MCP refuses requests without a token');

// Find a restaurant that serves a dairy dish
let dairyDish, dairyPlace;
for (let n = 1; n <= 30 && !dairyDish; n += 1) {
  dairyPlace = `R${String(n).padStart(3, '0')}`;
  const res = await any.call('get_menu', { restaurantId: dairyPlace });
  dairyDish = res.structuredContent?.dishes.find((d) => d.allergens.includes('dairy'));
}

const dairy = await connect({ allergens: ['dairy'] });
const menu = (await dairy.call('get_menu', { restaurantId: dairyPlace })).structuredContent;
check(menu.dishes.every((d) => !d.allergens.includes('dairy')), 'menu hides allergen dishes');
check((await dairy.call('add_to_cart', { dishId: dairyDish.id })).isError === true, 'allergen dish cannot be added');

const veg = await connect({ diet: 'veg' });
check((await veg.call('add_to_cart', { dishId: 'D0002' })).isError === true, 'non-veg dish cannot be added for a veg user');

const injected = JSON.stringify(await any.call('get_menu', { restaurantId: 'R007' }));
check(!injected.includes('description'), 'restaurant description (injected text) is never returned');
const fake = await any.call('place_order', { confirmationId: '0'.repeat(24) });
check(fake.isError === true, 'made-up confirmation id is refused');

const found = (await any.call('search_restaurants', {})).structuredContent.restaurants;
if (!found.length) {
  console.log('SKIP  ordering checks: no restaurant is open now. Run between 11:00 and 22:00 IST.');
} else {
  const dishes = found.flatMap((r) => r.dishes);
  const pricey = dishes.find((d) => d.price > 200) ?? dishes[0];

  await any.call('add_to_cart', { dishId: pricey.id, qty: 10 });
  const big = (await any.call('preview_order')).structuredContent;
  check(big?.needsHighValueConfirmation === true && !big.confirmationId, `₹${big?.total} order asks again`);

  await any.call('add_to_cart', { dishId: pricey.id, qty: 1 });
  const preview = (await any.call('preview_order')).structuredContent;
  const { confirmationId } = preview;
  const order = await any.call('place_order', { confirmationId });
  check(order.structuredContent?.status === 'PLACED', 'order is placed with a valid confirmation');
  check((await any.call('place_order', { confirmationId })).isError === true, 'confirmation cannot be reused');
  const orderId = order.structuredContent?.orderId;
  check(!(await any.call('track_order', { orderId })).isError, 'order can be tracked');
  check(!(await any.call('cancel_order', { orderId })).isError, 'new order can be cancelled');
}

await Promise.all(clients.map((c) => c.close()));
console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exitCode = failed ? 1 : 0;