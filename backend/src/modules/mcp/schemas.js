import { z } from 'zod';
import { ALLERGENS } from '../auth/user.model.js';

export const allergens = z.array(z.enum(ALLERGENS)).optional()
  .describe('Allergies the user mentioned in this conversation, added to their profile');

const dish = z.object({
  id: z.string(), name: z.string(), price: z.number(), vegType: z.string(),
  spiceLevel: z.number(), allergens: z.array(z.string()), rating: z.number(), etaMin: z.number(),
});
const restaurant = z.object({
  id: z.string(), name: z.string(), city: z.string(), cuisine: z.string(), rating: z.number(),
});
const line = z.object({
  dishId: z.string(), name: z.string().optional(), qty: z.number(),
  price: z.number(), lineTotal: z.number().optional(),
});
const cartPlace = z.object({ id: z.string().optional(), name: z.string().optional() });

const suggestion = z.object({
  id: z.string(), name: z.string(), price: z.number(), rating: z.number(),
  restaurantId: z.string(), restaurantName: z.string(), etaMin: z.number(),
});
export const suggestOutput = z.object({
  meal: z.string(), usual: z.array(suggestion), picks: z.array(suggestion),
  note: z.string().optional(),
});

export const searchOutput = z.object({
  note: z.string().optional(),
  restaurants: z.array(restaurant.extend({ dishes: z.array(dish) })),
});

export const menuOutput = restaurant.extend({
  openNow: z.boolean(), deliversToYou: z.boolean(),
  dishes: z.array(dish), hiddenCount: z.number(),
});

export const cartOutput = z.object({
  restaurant: cartPlace.optional(), items: z.array(line), total: z.number(),
  prepMin: z.number().optional(), etaMin: z.number().optional(),
  problems: z.array(z.string()), warnings: z.array(z.string()),
});

export const previewOutput = z.object({
  restaurant: cartPlace, items: z.array(line), total: z.number(), etaMin: z.number(),
  address: z.string().optional(), needsHighValueConfirmation: z.boolean().optional(),
  confirmationId: z.string().optional(), expiresAt: z.string().optional(),
  warnings: z.array(z.string()).optional(),
});

export const orderOutput = z.object({
  orderId: z.string(), status: z.string(), restaurantName: z.string(),
  items: z.array(line), total: z.number(), etaMin: z.number(), placedAt: z.string(),
});

export const diet = z.enum(['eggetarian', 'veg', 'jain']).optional()
  .describe('A stricter diet the user stated in this conversation');