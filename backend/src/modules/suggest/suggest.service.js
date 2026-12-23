import { Order } from '../orders/order.model.js';
import { catalog } from '../catalog/catalog.cache.js';
import { etaMinutes, isOpenNow } from '../catalog/eta.js';
import { blockReason, rulesFor } from '../guardrails/rules.js';

const MEALS = {
  breakfast: /Idli|Dosa|Upma|Vada|Paratha|Poha/,
  lunch: /Thali|Biryani|Rice|Dal|Paneer|Chole|Curry|Khichdi|Bowl|Salad/,
  snack: /Chaat|Puri|Vada Pav|Dabeli|Pav Bhaji|Roll|Brownie/,
  dinner: /Biryani|Paneer|Dal|Rogan|Butter Chicken|Noodles|Rice|Curry|Manchurian/,
};

export function mealNow(now = new Date()) {
  const hour = new Date(now.getTime() + 330 * 60000).getUTCHours(); // IST
  if (hour >= 5 && hour < 11) return 'breakfast';
  if (hour >= 11 && hour < 16) return 'lunch';
  if (hour >= 16 && hour < 19) return 'snack';
  return 'dinner';
}

// The user's most ordered dishes, and dishes that suit the time of day
export async function getSuggestions(user, { excludeAllergens, diet } = {}, now = new Date()) {
  const [{ restaurants, menus, centres }, past] = await Promise.all([
    catalog(),
    Order.find({ userId: user._id, cancelledAt: null }).sort({ placedAt: -1 }).limit(50).lean(),
  ]);
  const rules = rulesFor(user, excludeAllergens, diet);
  const to = user.location?.lat != null ? user.location : centres[user.city];
  const meal = mealNow(now);

  // Only dishes that are safe, in the user's city and open right now
  const available = restaurants
    .filter((r) => r.city === user.city && isOpenNow(r, now))
    .flatMap((r) =>
      (menus.get(r._id) || [])
        .filter((d) => !blockReason(d, rules))
        .map((d) => ({
          id: d._id, name: d.name, price: d.price, rating: d.rating,
          restaurantId: r._id, restaurantName: r.name, etaMin: etaMinutes(d.prepMin, r, to),
        }))
    );

  const times = new Map();
  for (const item of past.flatMap((o) => o.items)) {
    times.set(item.dishId, (times.get(item.dishId) || 0) + item.qty);
  }
  const usual = available
    .filter((d) => times.has(d.id))
    .sort((a, b) => times.get(b.id) - times.get(a.id))
    .slice(0, 3);

  const names = new Set();
  const picks = available
    .filter((d) => MEALS[meal].test(d.name) && d.price <= user.budget)
    .sort((a, b) => b.rating - a.rating || a.etaMin - b.etaMin)
    .filter((d) => !names.has(d.name) && names.add(d.name)) // three different dishes
    .slice(0, 3);

  return { meal, usual, picks };
}