import 'dotenv/config';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { seed } from '../scripts/seed.js';
import { Order } from '../src/modules/orders/order.model.js';
import { getSuggestions, mealNow } from '../src/modules/suggest/suggest.service.js';

const noon = new Date('2026-12-22T06:30:00Z'); // 12:00 IST
const user = { _id: new mongoose.Types.ObjectId(), city: 'Bengaluru', diet: 'veg', allergens: ['peanut'], budget: 500 };

before(async () => {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
  await mongoose.connect(uri, { dbName: 'twiggy_test_suggest' });
  await mongoose.connection.dropDatabase();
  await seed();
});
after(() => mongoose.disconnect());

test('meal follows the time in IST', () => {
  assert.equal(mealNow(new Date('2026-12-22T02:30:00Z')), 'breakfast'); // 08:00
  assert.equal(mealNow(noon), 'lunch');
  assert.equal(mealNow(new Date('2026-12-22T15:00:00Z')), 'dinner'); // 20:30
});

test('usual is the most ordered dish, and unsafe dishes never return', async () => {
  const start = await getSuggestions(user, {}, noon);
  assert.equal(start.usual.length, 0);
  assert.ok(start.picks.length);
  assert.ok(start.picks.every((d) => d.price <= 500));

  const [often, rare] = start.picks;
  await Order.create({
    userId: user._id, placedAt: noon,
    items: [{ dishId: rare.id, qty: 1 }, { dishId: often.id, qty: 3 }],
  });
  assert.equal((await getSuggestions(user, {}, noon)).usual[0].id, often.id);

  const strict = await getSuggestions(user, { excludeAllergens: ['dairy', 'gluten', 'soy', 'tree_nut'] }, noon);
  const { Dish } = await import('../src/modules/catalog/dish.model.js');
  const shown = await Dish.find({ _id: { $in: [...strict.usual, ...strict.picks].map((d) => d.id) } }).lean();
  assert.ok(shown.every((d) => !d.allergens.some((a) => ['dairy', 'gluten', 'soy', 'tree_nut', 'peanut'].includes(a))));
});