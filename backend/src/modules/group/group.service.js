import crypto from 'node:crypto';
import { Group } from './group.model.js';
import { User } from '../auth/user.model.js';
import { Dish } from '../catalog/dish.model.js';
import { catalog } from '../catalog/catalog.cache.js';
import { getMenu } from '../catalog/search.service.js';
import { etaMinutes, isOpenNow } from '../catalog/eta.js';
import { blockReason, rulesFor } from '../guardrails/rules.js';
import { Confirmation } from '../orders/confirmation.model.js';
import { Order } from '../orders/order.model.js';
import { HttpError } from '../../middleware/error.js';

async function find(code) {
  const group = await Group.findOne({ code }).lean();
  if (!group) throw new HttpError(404, 'This group link has expired');
  return group;
}

async function restaurantFor(user, id, now) {
  const r = (await catalog()).byId.get(id);
  if (!r) throw new HttpError(404, 'Restaurant not found');
  if (r.city !== user.city) throw new HttpError(422, `${r.name} does not deliver to ${user.city}`);
  if (!isOpenNow(r, now)) throw new HttpError(422, `${r.name} is closed right now`);
  return r;
}

export async function createGroup(host, restaurantId, now = new Date()) {
  await restaurantFor(host, restaurantId, now);
  const code = crypto.randomBytes(6).toString('hex');
  await Group.create({ code, hostId: host._id, restaurantId, items: [] });
  return { code };
}

export async function viewGroup(user, code, now = new Date()) {
  const group = await find(code);
  const menu = await getMenu(user, group.restaurantId, [], now); // only what is safe for this user
  const dishes = await Dish.find({ _id: { $in: group.items.map((i) => i.dishId) } }).lean();
  const byId = new Map(dishes.map((d) => [d._id, d]));
  const items = group.items.map((i) => ({
    dishId: i.dishId, qty: i.qty, by: i.by, mine: String(i.userId) === String(user._id), ready: (group.ready || []).includes(String(i.userId)),
    name: byId.get(i.dishId).name, price: byId.get(i.dishId).price,
  }));
  return {
    restaurant: menu.name,
    menu: menu.dishes,
    items,
    total: items.reduce((sum, i) => sum + i.price * i.qty, 0),
    isHost: String(group.hostId) === String(user._id),
    locked: group.locked,
    iAmReady: (group.ready || []).includes(String(user._id)),
    orderId: group.orderId,
  };
}

export async function setGroupItem(user, code, dishId, qty, now = new Date()) {
  const group = await find(code);
  if (group.orderId) throw new HttpError(409, 'This group order is already placed');
  if (group.locked) throw new HttpError(409, 'The host has locked this group');
  if (qty > 0) {
    const dish = await Dish.findById(dishId).lean();
    if (!dish || dish.restaurantId !== group.restaurantId) throw new HttpError(404, 'Dish not on this menu');
    const reason = blockReason(dish, rulesFor(user));
    if (reason) throw new HttpError(422, `Cannot add ${dish.name}: ${reason}`);
  }
  const open = { code, orderId: null, locked: { $ne: true } };
  await Group.updateOne(open, { $pull: { ready: String(user._id) } });
  await Group.updateOne(open, { $pull: { items: { userId: user._id, dishId } } });
  if (qty > 0) {
    await Group.updateOne(open, { $push: { items: { userId: user._id, by: user.email.split('@')[0], dishId, qty } } });
  }
  return viewGroup(user, code, now);
}

// Rechecks every dish against the diet and allergies of the person who added it
async function checked(host, code, now) {
  const group = await find(code);
  if (String(group.hostId) !== String(host._id)) throw new HttpError(403, 'Only the host can order');
  if (group.orderId) throw new HttpError(409, 'This group order is already placed');
  if (!group.items.length) throw new HttpError(422, 'Nobody has added anything yet');
  const r = await restaurantFor(host, group.restaurantId, now);
  const { centres } = await catalog();
  const to = host.location?.lat != null ? host.location : centres[host.city];

  const items = [];
  let prepMin = 0;
  for (const i of group.items) {
    const [dish, member] = await Promise.all([Dish.findById(i.dishId).lean(), User.findById(i.userId).lean()]);
    const reason = !dish || !member ? 'no longer available' : blockReason(dish, rulesFor(member));
    if (reason) throw new HttpError(422, `${i.by}'s ${dish?.name ?? 'dish'}: ${reason}`);
    prepMin = Math.max(prepMin, dish.prepMin);
    items.push({ dishId: dish._id, name: `${dish.name} (${i.by})`, qty: i.qty, price: dish.price });
  }
  const total = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const hash = crypto.createHash('sha256').update(JSON.stringify([code, items, host.address])).digest('hex');
  return { r, items, total, prepMin, etaMin: etaMinutes(prepMin, r, to), hash };
}

export async function previewGroup(host, code, confirmHighValue, now = new Date()) {
  const view = await checked(host, code, now);
  if (view.total > 2000 && !confirmHighValue) return { total: view.total, needsHighValueConfirmation: true };
  const c = await Confirmation.create({
    userId: host._id, cartHash: view.hash, expiresAt: new Date(now.getTime() + 5 * 60000),
  });
  return { total: view.total, etaMin: view.etaMin, confirmationId: c.id };
}

export async function placeGroup(host, code, confirmationId, now = new Date()) {
  const claim = /^[a-f0-9]{24}$/.test(confirmationId) && (await Confirmation.findOneAndUpdate(
    { _id: confirmationId, userId: host._id, usedAt: null, expiresAt: { $gt: now } },
    { usedAt: now }
  ));
  if (!claim) throw new HttpError(409, 'Confirmation expired. Review the order again.');
  const view = await checked(host, code, now);
  if (view.hash !== claim.cartHash) throw new HttpError(409, 'The group changed. Review the order again.');

  const taken = await Group.findOneAndUpdate({ code, orderId: null }, { orderId: 'placing' });
  if (!taken) throw new HttpError(409, 'This group order is already placed');
  const order = await Order.create({
    userId: host._id, restaurantId: view.r._id, restaurantName: view.r.name, items: view.items,
    total: view.total, address: host.address, prepMin: view.prepMin, etaMin: view.etaMin, placedAt: now,
  });
  await Group.updateOne({ code }, { orderId: order.id });
  return { orderId: order.id, total: view.total };
}

export async function setReady(user, code, ready) {
  await find(code);
  const change = ready ? { $addToSet: { ready: String(user._id) } } : { $pull: { ready: String(user._id) } };
  await Group.updateOne({ code, orderId: null }, change);
  return viewGroup(user, code);
}

export async function setLock(user, code, locked) {
  const group = await find(code);
  if (String(group.hostId) !== String(user._id)) throw new HttpError(403, 'Only the host can lock the group');
  await Group.updateOne({ code, orderId: null }, { locked });
  return viewGroup(user, code);
}

export async function listGroups(user) {
  const { byId } = await catalog();
  const groups = await Group.find({ $or: [{ hostId: user._id }, { 'items.userId': user._id }] })
    .sort({ createdAt: -1 })
    .lean();
  return groups.map((g) => ({
    code: g.code,
    restaurant: byId.get(g.restaurantId)?.name,
    isHost: String(g.hostId) === String(user._id),
    placed: Boolean(g.orderId),
  }));
}