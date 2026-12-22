import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import { Restaurant } from '../src/modules/catalog/restaurant.model.js';
import { Dish } from '../src/modules/catalog/dish.model.js';

const read = async (name) =>
  JSON.parse(await readFile(new URL(`../data/${name}.json`, import.meta.url)));

const upsert = (Model, docs) =>
  Model.bulkWrite(
    docs.map((d) => ({ replaceOne: { filter: { _id: d._id }, replacement: d, upsert: true } }))
  );

export async function seed() {
  const restaurants = (await read('restaurants')).map(
    ({ id, open_hours, is_open, price_band, ...r }) => ({
      ...r, _id: id, openHours: open_hours, isOpen: is_open, priceBand: price_band,
    })
  );
  const dishes = (await read('dishes')).map(
    ({ id, restaurant_id, veg_type, jain_friendly, spice_level, prep_minutes, ...d }) => ({
      ...d, _id: id, restaurantId: restaurant_id, vegType: veg_type,
      jainFriendly: jain_friendly, spiceLevel: spice_level, prepMin: prep_minutes,
    })
  );
  await upsert(Restaurant, restaurants);
  await upsert(Dish, dishes);
  return { restaurants: restaurants.length, dishes: dishes.length };
}

// Run only when called directly (npm run seed), not when a test imports it
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { connectDb } = await import('../src/config/db.js');
  await connectDb();
  console.log('Seeded', await seed());
  await mongoose.disconnect();
}