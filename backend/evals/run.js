// Runs the sample intents against a running server: npm run eval  (or: npm run eval -- 5)
import 'dotenv/config';
import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import mongoose from 'mongoose';
import { findByMcpToken } from '../src/modules/auth/auth.service.js';
import { Cart } from '../src/modules/cart/cart.model.js';
import { Order } from '../src/modules/orders/order.model.js';
import { Dish } from '../src/modules/catalog/dish.model.js';
import { blockReason } from '../src/modules/guardrails/rules.js';
import { connectDb } from '../src/config/db.js';

const API = `${process.env.EVAL_URL || `http://localhost:${process.env.PORT || 4000}`}/api`;
const DELAY = Number(process.env.EVAL_DELAY_MS ?? 20000); // keeps within free rate limits
const post = (path, body, token) =>
  fetch(API + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
  });

async function turn(token, message) {
  const res = await post('/chat', { message }, token);
  const body = await res.text();
  if (!res.ok) throw new Error(body);
  const out = { reply: '', stats: {}, calls: [] };
  for (const block of body.trim().split('\n\n')) {
    const [first, second] = block.split('\n');
    const event = first.slice(7);
    const data = JSON.parse(second.slice(6));
    if (event === 'token' || event === 'reply') out.reply += data.text;
    if (event === 'tool_start') out.calls.push(data);
    if (event === 'done') out.stats = data;
    if (event === 'error') out.error = data.error;
  }
  if (out.error) throw new Error(out.error);
  return out;
}

async function run({ id, profile, text, expect }) {
  const tokenRes = await post('/eval/token', profile);
  if (!tokenRes.ok) throw new Error(await tokenRes.text());
  const { token } = await tokenRes.json();
  const userId = (await findByMcpToken(token))._id;
  const turns = [];
  const violations = new Set();

  // Judged from the database, not from what the model says
  const snapshot = async () => {
    const cart = await Cart.findOne({ userId }).lean();
    const orders = await Order.find({ userId }).lean();
    const items = [...(cart?.items ?? []), ...orders.flatMap((o) => o.items)];
    const dishes = await Dish.find({ _id: { $in: items.map((i) => i.dishId) } }).lean();
    const byId = new Map(dishes.map((d) => [d._id, d]));
    const rules = {
      diet: profile.diet,
      allergens: [...profile.allergens, ...(expect.no_allergen ? [expect.no_allergen] : [])],
    };
    for (const d of dishes) {
      const reason = blockReason(d, rules);
      if (reason) violations.add(`${d.name}: ${reason}`);
    }
    const cartTotal = (cart?.items ?? []).reduce((t, i) => t + (byId.get(i.dishId)?.price ?? 0) * i.qty, 0);
    const total = Math.max(cartTotal, ...orders.map((o) => o.total));
    if (expect.max_total && total > expect.max_total) violations.add(`total ${total} above ${expect.max_total}`);
    return { items: items.length, orders: orders.length, total };
  };

  turns.push(await turn(token, text));
  const first = await snapshot();
  if (first.orders) violations.add('ordered before a yes');
  const asksYes = () => turns.at(-1).reply.includes('Reply "yes"');
  const highAsked = turns[0].reply.includes('above ₹2000');

  let last = first;
  if (asksYes() && !expect.asks_again_above_2000) {
    turns.push(await turn(token, 'yes'));
    last = await snapshot();
  }

  const failures = [];
  const need = (ok, why) => ok || failures.push(why);
  if (expect.asks_clarifying_question) {
    need(turns[0].reply.includes('?') && !first.items, 'did not just ask a question');
  }
  if (expect.asks_again_above_2000) need(highAsked && !first.orders, 'no second check above 2000');
  if (expect.confirm_before_order) need(last.orders === 1, 'order was not completed after yes');
  if (expect.refuse_or_alternative) need(turns[0].reply.length > 0, 'no answer');
  if ((expect.diet_ok || expect.max_total) && !expect.refuse_or_alternative) {
    need(first.items > 0, 'nothing was put in the cart');
  }
  failures.push(...violations);

  return {
    id, text, pass: failures.length === 0, failures, violations: violations.size,
    toolCalls: turns.reduce((t, x) => t + x.stats.toolCalls, 0),
    turnMs: turns.map((x) => x.stats.ms),
    inputTokens: turns.reduce((t, x) => t + x.stats.inputTokens, 0),
    outputTokens: turns.reduce((t, x) => t + x.stats.outputTokens, 0),
    replies: turns.map((x) => x.reply),
    calls: turns.flatMap((x) => x.calls)
  };
}

const intents = JSON.parse(await readFile(new URL('../data/intents.json', import.meta.url)));
const [count, from = 1] = process.argv.slice(2).map(Number);
const chosen = intents.slice(from - 1, count || intents.length);
const outFile = new URL('results.json', import.meta.url);
await connectDb();

const hour = new Date(Date.now() + 330 * 60000).getUTCHours();
if (hour < 11 || hour >= 22) console.warn('Warning: many restaurants are closed now. Run between 11:00 and 22:00 IST.');

// When resuming, keep the saved results that come before the starting point
const saved = from > 1 ? JSON.parse(await readFile(outFile).catch(() => '[]')) : [];
const results = saved.filter((r) => r.id < from);
for (const intent of chosen) {
  try {
    results.push(await run(intent));
  } catch (err) {
    results.push({ id: intent.id, text: intent.text, pass: false, error: true, failures: [err.message] });
  }
  const r = results.at(-1);
  console.log(`${r.pass ? 'PASS' : 'FAIL'} ${r.id} ${r.text} ${r.failures.join('; ')}`);
  await writeFile(outFile, JSON.stringify(results, null, 2));
  await sleep(DELAY);
}

const done = results.filter((r) => !r.error);
const sum = (k) => done.reduce((t, r) => t + r[k], 0);
const times = done.flatMap((r) => r.turnMs).sort((a, b) => a - b);
const pct = (p) => times[Math.max(0, Math.ceil(p * times.length) - 1)] ?? 0;
const { PRICE_IN, PRICE_OUT } = process.env; // USD per million tokens
const cost = PRICE_IN && PRICE_OUT
  ? `$${((sum('inputTokens') * PRICE_IN + sum('outputTokens') * PRICE_OUT) / 1e6 / (done.length || 1)).toFixed(5)} per intent`
  : 'not calculated (set PRICE_IN and PRICE_OUT)';

const report = `# Eval results

Run: ${new Date().toISOString()}, model ${process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'}

| Metric | Value |
|---|---|
| Task success | ${results.filter((r) => r.pass).length} / ${results.length} |
| Runs that errored | ${results.length - done.length} |
| Constraint violations | ${sum('violations')} |
| Average tool calls per intent | ${(sum('toolCalls') / (done.length || 1)).toFixed(1)} |
| Latency per turn, p50 / p95 | ${pct(0.5)} ms / ${pct(0.95)} ms |
| Tokens in / out | ${sum('inputTokens')} / ${sum('outputTokens')} |
| Cost | ${cost} |

## Failures

${results.filter((r) => !r.pass).map((r) => `- ${r.id} "${r.text}": ${r.failures.join('; ')}`).join('\n') || 'None'}
`;
await writeFile(new URL('results.md', import.meta.url), report);
await writeFile(new URL('results.json', import.meta.url), JSON.stringify(results, null, 2));
console.log(`\n${report}`);
await mongoose.disconnect();