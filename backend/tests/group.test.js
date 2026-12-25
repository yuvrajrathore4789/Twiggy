import 'dotenv/config';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { seed } from '../scripts/seed.js';
import { User } from '../src/modules/auth/user.model.js';
import { Dish } from '../src/modules/catalog/dish.model.js';
import * as groups from '../src/modules/group/group.service.js';

const noon = new Date('2026-12-22T06:30:00Z');
before(async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017', { dbName: 'twiggy_test_group' });
  await mongoose.connection.dropDatabase();
  await seed();
});
after(() => mongoose.disconnect());

test('each member is checked against their own diet', async () => {
  const make = (email, diet) => User.create({ email, diet, city: 'Bengaluru', passwordHash: 'x' });
  const host = (await make('host@t.com', 'nonveg')).toObject();
  const friend = (await make('friend@t.com', 'veg')).toObject();
  const meat = await Dish.findById('D0002').lean();
  const { code } = await groups.createGroup(host, meat.restaurantId, noon);
  await assert.rejects(groups.setGroupItem(friend, code, meat._id, 1, noon), /not vegetarian/);
  await groups.setGroupItem(host, code, meat._id, 1, noon);
  const { confirmationId } = await groups.previewGroup(host, code, false, noon);
  assert.ok((await groups.placeGroup(host, code, confirmationId, noon)).orderId);
  await assert.rejects(groups.placeGroup(host, code, confirmationId, noon), /expired/);
});