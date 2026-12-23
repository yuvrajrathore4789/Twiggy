import { catalog } from './catalog.cache.js';
import { etaMinutes, isOpenNow } from './eta.js';
import { blockReason, rulesFor } from '../guardrails/rules.js';
import { HttpError } from '../../middleware/error.js';

const locationOf = (user, centres) =>
  user.location?.lat != null ? user.location : centres[user.city];

const toDish = (d, r, to) => ({
  id: d._id, name: d.name, price: d.price, vegType: d.vegType, spiceLevel: d.spiceLevel,
  allergens: d.allergens, rating: d.rating, etaMin: etaMinutes(d.prepMin, r, to),
});

const toRestaurant = (r) => ({
  id: r._id, name: r.name, city: r.city, cuisine: r.cuisine, rating: r.rating,
});

export async function searchRestaurants(user, f = {}, now = new Date()) {
  const { restaurants, menus, centres } = await catalog();
  const rules = rulesFor(user, f.excludeAllergens, f.diet);
  const to = locationOf(user, centres);
  const has = (text, part) => !part || text.toLowerCase().includes(part.toLowerCase());

  return restaurants
    .filter((r) => r.city === user.city && isOpenNow(r, now))
    .filter((r) => has(r.cuisine, f.cuisine) && r.rating >= (f.minRating ?? 0))
    .map((r) => {
      const dishes = (menus.get(r._id) || [])
        .filter((d) => !blockReason(d, rules))
        .filter((d) => !f.veg || d.vegType === 'veg')
        .filter((d) => d.price <= (f.maxPrice ?? Infinity) && d.spiceLevel >= (f.minSpice ?? 0))
        .filter((d) => has(d.name, f.query))
        .map((d) => toDish(d, r, to))
        .filter((d) => d.etaMin <= (f.maxEtaMin ?? Infinity))
        .sort((a, b) => b.rating - a.rating)
        .slice(0, 3);
      return { ...toRestaurant(r), dishes };
    })
    .filter((r) => r.dishes.length)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 5);
}

// Says why a search is empty, so the model does not keep retrying
export async function emptyReason(user, now = new Date()) {
  const { restaurants } = await catalog();
  const open = restaurants.some((r) => r.city === user.city && isOpenNow(r, now));
  return open
    ? 'No dish matched these filters.'
    : `No restaurant in ${user.city} is open right now, so changing filters will not help.`;
}

export async function getMenu(user, restaurantId, extra = [], now = new Date(), diet) {
  const { byId, menus, centres } = await catalog();
  const r = byId.get(restaurantId);
  if (!r) throw new HttpError(404, 'Restaurant not found');
  const rules = rulesFor(user, extra, diet);
  const all = menus.get(r._id) || [];
  const safe = all.filter((d) => !blockReason(d, rules));
  const to = locationOf(user, centres);
  return {
    ...toRestaurant(r),
    openNow: isOpenNow(r, now),
    deliversToYou: r.city === user.city,
    dishes: safe.map((d) => toDish(d, r, to)),
    hiddenCount: all.length - safe.length,
  };
}