import crypto from 'node:crypto';
import { isValidObjectId } from 'mongoose';
import { Cart } from '../cart/cart.model.js';
import { readCart } from '../cart/cart.service.js';
import { Confirmation } from './confirmation.model.js';
import { Order } from './order.model.js';
import { HttpError } from '../../middleware/error.js';

export const HIGH_VALUE = 2000;
const TTL_MS = 5 * 60 * 1000;

// Changes if the items, quantities, prices or delivery details change
const hashOf = (user, { cart, items }) =>
  crypto
    .createHash('sha256')
    .update(
      JSON.stringify([
        cart.restaurantId,
        items.map((i) => [i.dishId, i.qty, i.price]).sort(),
        user.city, user.address, user.location?.lat, user.location?.lng,
      ])
    )
    .digest('hex');

async function checkedCart(user, now) {
  const view = await readCart(user, now);
  if (!view.items.length) throw new HttpError(422, 'Your cart is empty');
  if (view.problems.length) throw new HttpError(422, view.problems.join('; '));
  return view;
}

export async function previewOrder(user, { confirmHighValue = false, maxTotal } = {}, now = new Date()) {
  const view = await checkedCart(user, now);
  const { restaurant, items, total, etaMin } = view;
  if (maxTotal && total > maxTotal) {
    throw new HttpError(422, `Total ₹${total} is above your limit of ₹${maxTotal}`);
  }
  const warnings = total > user.budget ? [`Above your usual budget of ₹${user.budget}`] : [];
  const preview = { restaurant, items, total, etaMin, address: user.address, warnings };
  if (total > HIGH_VALUE && !confirmHighValue) {
    return { ...preview, needsHighValueConfirmation: true };
  }
  const confirmation = await Confirmation.create({
    userId: user._id,
    cartHash: hashOf(user, view),
    expiresAt: new Date(now.getTime() + TTL_MS),
  });
  return { ...preview, confirmationId: confirmation.id, expiresAt: confirmation.expiresAt };
}

export async function placeOrder(user, confirmationId, now = new Date()) {
  const invalid = new HttpError(409, 'Confirmation is invalid or expired. Preview the order again.');
  if (!isValidObjectId(confirmationId)) throw invalid;

  // Atomic claim: an id can only ever be used once
  const claim = await Confirmation.findOneAndUpdate(
    { _id: confirmationId, userId: user._id, usedAt: null, expiresAt: { $gt: now } },
    { usedAt: now }
  );
  if (!claim) throw invalid;

  const view = await checkedCart(user, now);
  if (hashOf(user, view) !== claim.cartHash) {
    throw new HttpError(409, 'Your cart changed. Preview the order again.');
  }

  // Taking the cart atomically stops two confirmations placing the same order
  const taken = await Cart.findOneAndDelete({ _id: view.cart._id, updatedAt: view.cart.updatedAt });
  if (!taken) throw new HttpError(409, 'Your cart changed. Preview the order again.');

  const order = await Order.create({
    userId: user._id,
    restaurantId: view.restaurant.id,
    restaurantName: view.restaurant.name,
    items: view.items,
    total: view.total,
    address: user.address,
    prepMin: view.prepMin,
    etaMin: view.etaMin,
    placedAt: now,
  });
  return toOrder(order, now);
}

// Simulator: status is worked out from the time elapsed, so no background job is needed.
// SIM_SPEED=10 runs it ten times faster for demos.
export function statusOf(order, now = new Date()) {
  if (order.cancelledAt) return 'CANCELLED';
  const min = ((now - order.placedAt) / 60000) * Number(process.env.SIM_SPEED || 1);
  const dispatch = Math.max(order.prepMin, 4);
  if (min < 1) return 'PLACED';
  if (min < 3) return 'ACCEPTED';
  if (min < dispatch) return 'PREPARING';
  if (min < Math.max(order.etaMin, dispatch + 1)) return 'OUT_FOR_DELIVERY';
  return 'DELIVERED';
}

const toOrder = (o, now) => ({
  orderId: o.id,
  status: statusOf(o, now),
  restaurantName: o.restaurantName,
  items: o.items.map(({ dishId, name, qty, price }) => ({ dishId, name, qty, price })),
  total: o.total,
  etaMin: o.etaMin,
  placedAt: o.placedAt,
});

async function findOrder(user, id) {
  const order = isValidObjectId(id) && (await Order.findOne({ _id: id, userId: user._id }));
  if (!order) throw new HttpError(404, 'Order not found');
  return order;
}

export const trackOrder = async (user, id, now = new Date()) =>
  toOrder(await findOrder(user, id), now);

export async function listOrders(user, now = new Date()) {
  const orders = await Order.find({ userId: user._id }).sort({ placedAt: -1 }).limit(20);
  return orders.map((o) => toOrder(o, now));
}

export async function cancelOrder(user, id, now = new Date()) {
  const order = await findOrder(user, id);
  const status = statusOf(order, now);
  if (!['PLACED', 'ACCEPTED'].includes(status)) {
    throw new HttpError(409, `Cannot cancel an order that is ${status}`);
  }
  order.cancelledAt = now;
  await order.save();
  return toOrder(order, now);
}