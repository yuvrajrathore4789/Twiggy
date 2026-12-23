import { Cart } from './cart.model.js';
import { Dish } from '../catalog/dish.model.js';
import { catalog } from '../catalog/catalog.cache.js';
import { etaMinutes, isOpenNow } from '../catalog/eta.js';
import { HttpError } from '../../middleware/error.js';
import { blockReason, rulesFor, stricter } from '../guardrails/rules.js';

function checkRestaurant(user, r, now) {
  if (!r) throw new HttpError(404, 'Restaurant not found');
  if (r.city !== user.city) throw new HttpError(422, `${r.name} does not deliver to ${user.city}`);
  if (!isOpenNow(r, now)) throw new HttpError(422, `${r.name} is closed right now`);
}

// Rechecks every rule on every read, so preview and place cannot skip them
export async function readCart(user, now = new Date()) {
  const cart = await Cart.findOne({ userId: user._id }).lean();
  if (!cart?.items.length) return { cart, items: [], total: 0, problems: [] };

  const { byId, menus, centres } = await catalog();
  const r = byId.get(cart.restaurantId);
  const to = user.location?.lat != null ? user.location : centres[user.city];
  const rules = rulesFor(user, cart.extraAllergens, cart.extraDiet);
  const byDish = new Map((menus.get(cart.restaurantId) || []).map((d) => [d._id, d]));
  const dishes = cart.items.map((i) => byDish.get(i.dishId)).filter(Boolean);

  const problems = [];
  try {
    checkRestaurant(user, r, now);
  } catch (err) {
    problems.push(err.message);
  }

  const items = cart.items.map(({ dishId, qty }) => {
    const d = byDish.get(dishId);
    const reason = d ? blockReason(d, rules) : 'no longer available';
    if (reason) problems.push(`${d?.name ?? dishId}: ${reason}`);
    return { dishId, name: d?.name, qty, price: d?.price ?? 0, lineTotal: (d?.price ?? 0) * qty };
  });

  return {
    cart,
    restaurant: { id: r?._id, name: r?.name },
    items,
    total: items.reduce((sum, i) => sum + i.lineTotal, 0),
    prepMin: Math.max(0, ...dishes.map((d) => d.prepMin)),
    etaMin: r && to ? Math.max(0, ...dishes.map((d) => etaMinutes(d.prepMin, r, to))) : 0,
    problems,
  };
}

export async function viewCart(user, now) {
  const { cart, ...view } = await readCart(user, now);
  const warnings = view.total > user.budget ? [`Above your usual budget of ₹${user.budget}`] : [];
  return { ...view, warnings };
}

// qty is the final quantity, not an increment. 0 removes the dish.
export async function setItem(user, { dishId, qty = 1, excludeAllergens = [], diet }, now = new Date()) {
  const cart = await Cart.findOneAndUpdate(
    { userId: user._id },
    { $addToSet: { extraAllergens: { $each: excludeAllergens } } },
    { upsert: true, returnDocument: 'after' }
  );
  if (diet) {
    cart.extraDiet = stricter(cart.extraDiet ?? user.diet, diet);
    await cart.save(); // keep the limit even if this add is refused
  }
  const rest = cart.items.filter((i) => i.dishId !== dishId);

  if (qty > 0) {
    const dish = await Dish.findById(dishId).lean();
    if (!dish) throw new HttpError(404, 'Dish not found');
    const reason = blockReason(dish, rulesFor(user, cart.extraAllergens, cart.extraDiet));
    if (reason) throw new HttpError(422, `Cannot add ${dish.name}: ${reason}`);
    const { byId } = await catalog();
    checkRestaurant(user, byId.get(dish.restaurantId), now);
    if (rest.length && cart.restaurantId !== dish.restaurantId) {
      throw new HttpError(409, 'Your cart has another restaurant. Remove those items first.');
    }
    cart.restaurantId = dish.restaurantId;
    rest.push({ dishId, qty });
  }

  cart.items = rest;
  await cart.save();
  return viewCart(user, now);
}
// Limits stated after dishes were added must still apply to them
export async function addLimits(user, excludeAllergens = [], diet) {
  const cart = await Cart.findOne({ userId: user._id });
  if (!cart) return;
  cart.extraAllergens = [...new Set([...cart.extraAllergens, ...excludeAllergens])];
  if (diet) cart.extraDiet = stricter(cart.extraDiet ?? user.diet, diet);
  await cart.save();
}

export const clearCart = (user) => Cart.deleteOne({ userId: user._id });