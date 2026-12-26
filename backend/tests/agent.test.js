import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AIMessage, HumanMessage } from '@langchain/core/messages';
import { MemorySaver } from '@langchain/langgraph';
import { buildGraph } from '../src/modules/agent/graph.js';
import { isYes, spokenAllergens, spokenBudget, spokenDiet } from '../src/modules/agent/constraints.js';

const tools = ['add_to_cart', 'preview_order', 'place_order'].map((name) => ({
  name, description: name, inputSchema: { type: 'object', properties: {} },
}));
const ok = (data) => ({ structuredContent: data, content: [{ type: 'text', text: JSON.stringify(data) }] });
const toolCall = (name, args = {}) =>
  new AIMessage({ content: '', tool_calls: [{ name, args, id: `${name}-${Math.random()}` }] });

// A scripted model and fake tools: no API key, database or opening hours needed
function setup(script, total = 300) {
  const calls = [];
  const model = { bindTools: () => ({ invoke: async () => script.shift() ?? new AIMessage('ok') }) };
  const callTool = async (name, args) => {
    calls.push([name, args]);
    if (name === 'place_order') return ok({ orderId: 'o1', total, etaMin: 30 });
    const high = total > 2000 && !args.confirmHighValue;
    return ok({
      restaurant: { name: 'R' }, items: [{ qty: 1, name: 'Dosa', lineTotal: total }], total, etaMin: 30,
      ...(high ? { needsHighValueConfirmation: true } : { confirmationId: 'c1' }),
    });
  };
  const graph = buildGraph({ model, tools, callTool, checkpointer: new MemorySaver() });
  const config = { configurable: { thread_id: 't' } };
  const say = async (text) =>
    (await graph.invoke({ messages: [new HumanMessage(text)] }, config)).messages.at(-1).text;
  return { say, calls, names: () => calls.map((c) => c[0]) };
}

test('reads allergies, budget and yes from plain words', () => {
  assert.deepEqual(spokenAllergens('no peanuts please'), ['peanut']);
  assert.equal(spokenBudget('something under ₹300 in 30 minutes'), 300);
  assert.equal(spokenBudget('arrives within 30 minutes'), null);
  assert.equal(isYes('yes, place it'), true);
  assert.equal(isYes('yes but make it two'), false);
  assert.equal(isYes('place order'), true);
  assert.equal(isYes('ok'), false);
});

test('places only after yes, and chat limits are enforced by code', async () => {
  const { say, calls, names } = setup([toolCall('add_to_cart'), toolCall('preview_order')]);
  assert.match(await say('dosa under 500, no dairy'), /Reply "yes"/);
  assert.deepEqual(calls[0][1].excludeAllergens, ['dairy']);
  assert.equal(calls[1][1].maxTotal, 500);
  assert.ok(!names().includes('place_order'));
  assert.match(await say('yes'), /Order placed/);
});

test('the model cannot place an order or skip the high value check', async () => {
  const { say, names } = setup([toolCall('place_order', { confirmationId: 'c1' })]);
  await say('order now');
  assert.ok(!names().includes('place_order'));

  const big = setup([toolCall('preview_order', { confirmHighValue: true })], 2500);
  assert.match(await big.say('big order'), /above ₹2000/);
  assert.match(await big.say('yes'), /once more/);
  assert.ok(!big.names().includes('place_order'));
  assert.match(await big.say('yes'), /Order placed/);
});

test('a change drops the pending confirmation', async () => {
  const { say, names } = setup([toolCall('preview_order')]);
  await say('dosa');
  await say('actually wait');
  await say('yes');
  assert.ok(!names().includes('place_order'));
});

test('reads a stricter diet, nut allergies and Hinglish limits', () => {
  assert.equal(spokenDiet("I'm vegetarian, order something"), 'veg');
  assert.equal(spokenDiet('a light jain lunch'), 'jain');
  assert.equal(spokenDiet('one veg biryani'), null);
  assert.equal(spokenDiet('I am non-veg'), null);
  assert.deepEqual(spokenAllergens('I am allergic to nuts'), ['peanut', 'tree_nut']);
  assert.equal(spokenBudget('300 ke andar kuch spicy'), 300);
  assert.equal(spokenBudget('30 minute ke andar'), null);
});

test('adding a dish previews it without another model call', async () => {
  const script = [toolCall('add_to_cart', { dishId: 'D1' }), new AIMessage('unused')];
  const { say, names } = setup(script);
  assert.match(await say('a dosa'), /Reply "yes"/);
  assert.deepEqual(names(), ['add_to_cart', 'preview_order']);
  assert.equal(script.length, 1);
});

test('my usual is previewed with no model call, then placed on yes', async () => {
  const calls = [];
  const model = { bindTools: () => ({ invoke: async () => assert.fail('model was called') }) };
  const callTool = async (name) => {
    calls.push(name);
    if (name === 'get_suggestions') return ok({ usual: [{ id: 'D1' }] });
    if (name === 'place_order') return ok({ orderId: 'o1', total: 200, etaMin: 30 });
    return ok({ restaurant: { name: 'R' }, items: [], total: 200, etaMin: 30, confirmationId: 'c1' });
  };
  const graph = buildGraph({ model, tools, callTool, checkpointer: new MemorySaver() });
  const say = async (text) =>
    (await graph.invoke({ messages: [new HumanMessage(text)] }, { configurable: { thread_id: 'u' } })).messages.at(-1).text;
  assert.match(await say('order my usual'), /Reply "yes"/);
  assert.match(await say('yes'), /Order placed/);
  assert.deepEqual(calls, ['get_suggestions', 'add_to_cart', 'preview_order', 'place_order']);
});

test('a turn that keeps failing stops with a reason instead of looping', async () => {
  const script = Array.from({ length: 8 }, () => toolCall('add_to_cart', { dishId: 'D1' }));
  const model = { bindTools: () => ({ invoke: async () => script.shift() }) };
  const callTool = async () => ({ isError: true, content: [{ type: 'text', text: 'Dosa is closed' }] });
  const graph = buildGraph({ model, tools, callTool, checkpointer: new MemorySaver() });
  const out = await graph.invoke(
    { messages: [new HumanMessage('a dosa')] },
    { configurable: { thread_id: 's' }, recursionLimit: 14 }
  );
  assert.match(out.messages.at(-1).text, /could not finish that\. Dosa is closed/);
  assert.equal(script.length, 4);
});