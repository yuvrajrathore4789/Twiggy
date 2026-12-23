import 'dotenv/config';
import './sim-speed.js';
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { seed } from '../scripts/seed.js';
import { Dish } from '../src/modules/catalog/dish.model.js';
import { catalog } from '../src/modules/catalog/catalog.cache.js';
import { isOpenNow } from '../src/modules/catalog/eta.js';
import { setItem, clearCart } from '../src/modules/cart/cart.service.js';
import * as orders from '../src/modules/orders/order.service.js';

const noon = new Date('2026-12-22T06:30:00Z'); // 12:00 IST
const later = (min) => new Date(noon.getTime() + min * 60000);
const user = {
  _id: new mongoose.Types.ObjectId(), city: 'Bengaluru', diet: 'veg',
  allergens: ['peanut'], budget: 500, address: 'MG Road',
};
let safe, dairy, peanut, meat;

before(async () => {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
  await mongoose.connect(uri, { dbName: 'twiggy_test_orders' });
  await mongoose.connection.dropDatabase();
  await mongoose.syncIndexes();
  await seed();
  const { restaurants } = await catalog();
  const ids = restaurants.filter((r) => r.city === user.city && isOpenNow(r, noon)).map((r) => r._id);
  const find = (q) => Dish.findOne({ restaurantId: { $in: ids }, price: { $gte: 150 }, ...q }).lean();
  safe = await find({ vegType: 'veg', allergens: { $ne: 'peanut' } });
  dairy = await find({ vegType: 'veg', allergens: { $eq: 'dairy', $ne: 'peanut' } });
  peanut = await find({ vegType: 'veg', allergens: 'peanut' });
  meat = await find({ vegType: 'nonveg' });
});
beforeEach(() => clearCart(user));
after(() => mongoose.disconnect());

const add = (dish, extra) => setItem(user, { dishId: dish._id, ...extra }, noon);

test('blocks allergens, diet and allergies said in chat', async () => {
  await assert.rejects(add(peanut), /peanut/);
  await assert.rejects(add(meat), /not vegetarian/);
  await assert.rejects(add(dairy, { excludeAllergens: ['dairy'] }), /dairy/);
  await assert.rejects(add(dairy), /dairy/); // the chat allergy stays on the cart
});

test('a confirmation id works exactly once', async () => {
  await add(safe);
  const { confirmationId } = await orders.previewOrder(user, {}, noon);
  const order = await orders.placeOrder(user, confirmationId, noon);
  assert.equal(order.status, 'PLACED');
  await assert.rejects(orders.placeOrder(user, confirmationId, noon), /invalid or expired/);
});

test('rejects made-up, expired and stale confirmations', async () => {
  await add(safe);
  await assert.rejects(orders.placeOrder(user, 'abc', noon), /invalid/);
  const old = await orders.previewOrder(user, {}, noon);
  await assert.rejects(orders.placeOrder(user, old.confirmationId, later(6)), /expired/);
  const stale = await orders.previewOrder(user, {}, noon);
  await add(safe, { qty: 3 });
  await assert.rejects(orders.placeOrder(user, stale.confirmationId, noon), /cart changed/);
});

test('asks again above 2000 and respects a spoken limit', async () => {
  await add(safe, { qty: 20 });
  const first = await orders.previewOrder(user, {}, noon);
  assert.equal(first.needsHighValueConfirmation, true);
  assert.equal(first.confirmationId, undefined);
  const second = await orders.previewOrder(user, { confirmHighValue: true }, noon);
  assert.ok(second.confirmationId);
  await assert.rejects(orders.previewOrder(user, { maxTotal: 300 }, noon), /above your limit/);
});

test('status moves on and cancel is only early', async () => {
  await add(safe);
  const { confirmationId } = await orders.previewOrder(user, {}, noon);
  const { orderId } = await orders.placeOrder(user, confirmationId, noon);
  assert.equal((await orders.trackOrder(user, orderId, later(2))).status, 'ACCEPTED');
  assert.equal((await orders.trackOrder(user, orderId, later(300))).status, 'DELIVERED');
  await assert.rejects(orders.cancelOrder(user, orderId, later(10)), /Cannot cancel/);
  assert.equal((await orders.cancelOrder(user, orderId, later(2))).status, 'CANCELLED');
});

test('a diet said in chat blocks a dish the profile allows', async () => {
  const flexible = { ...user, diet: 'nonveg' };
  await assert.rejects(setItem(flexible, { dishId: meat._id, diet: 'veg' }, noon), /not vegetarian/);
  await assert.rejects(setItem(flexible, { dishId: meat._id }, noon), /not vegetarian/);
});
