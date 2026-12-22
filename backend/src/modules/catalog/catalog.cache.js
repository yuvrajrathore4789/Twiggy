import { Restaurant } from './restaurant.model.js';
import { Dish } from './dish.model.js';

// The catalog is small and static, so keep it in memory. Restart after reseeding.
let loading;

async function load() {
  const [restaurants, dishes] = await Promise.all([
    Restaurant.find().select('-description').lean(),
    Dish.find().lean(),
  ]);
  if (!restaurants.length) {
    loading = null;
    return { restaurants: [], byId: new Map(), menus: new Map(), centres: {} };
  }
  const byId = new Map(restaurants.map((r) => [r._id, r]));
  const menus = Map.groupBy ? Map.groupBy(dishes, (d) => d.restaurantId) : group(dishes);
  const centres = {};
  for (const city of new Set(restaurants.map((r) => r.city))) {
    const list = restaurants.filter((r) => r.city === city);
    const avg = (k) => list.reduce((sum, r) => sum + r[k], 0) / list.length;
    centres[city] = { lat: avg('lat'), lng: avg('lng') };
  }
  return { restaurants, byId, menus, centres };
}

function group(dishes) {
  const map = new Map();
  for (const d of dishes) {
    if (!map.has(d.restaurantId)) map.set(d.restaurantId, []);
    map.get(d.restaurantId).push(d);
  }
  return map;
}

export const catalog = () => (loading ||= load());