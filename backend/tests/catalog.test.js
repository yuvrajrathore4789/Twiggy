import 'dotenv/config';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { seed } from '../scripts/seed.js';
import { searchRestaurants, getMenu, emptyReason } from '../src/modules/catalog/search.service.js';
import { isOpenNow } from '../src/modules/catalog/eta.js';

const noon = new Date('2026-12-22T06:30:00Z'); // 12:00 IST
const user = { city: 'Bengaluru', diet: 'veg', allergens: ['peanut'] };

before(async () => {
  await mongoose.connect(process.env.MONGO_URI, { dbName: 'twiggy_test_catalog' });
  await seed();
});
after(() => mongoose.disconnect());

test('search respects diet, allergies, price and ETA', async () => {
  const found = await searchRestaurants(user, { maxPrice: 300, maxEtaMin: 45, minSpice: 4 }, noon);
  assert.ok(found.length);
  for (const d of found.flatMap((r) => r.dishes)) {
    assert.equal(d.vegType, 'veg');
    assert.ok(!d.allergens.includes('peanut'));
    assert.ok(d.price <= 300 && d.etaMin <= 45 && d.spiceLevel >= 4);
  }
});

test('menu hides unsafe dishes and never returns the description', async () => {
  const menu = await getMenu(user, 'R007', ['dairy'], noon);
  assert.ok(menu.hiddenCount > 0);
  assert.equal(menu.description, undefined);
  assert.ok(menu.dishes.every((d) => !d.allergens.includes('dairy')));
});

test('opening hours that cross midnight, in IST', () => {
  const r = { isOpen: true, openHours: '18:00-02:00' };
  assert.equal(isOpenNow(r, new Date('2026-12-22T19:30:00Z')), true); // 01:00 IST
  assert.equal(isOpenNow(r, noon), false);
  assert.equal(isOpenNow({ ...r, isOpen: false }, new Date('2026-12-22T15:00:00Z')), false);
});

test('an empty search says whether anything is open', async () => {
  assert.match(await emptyReason(user, noon), /No dish matched/);
  assert.match(await emptyReason({ city: 'Nowhere' }, noon), /is open right now/);
});