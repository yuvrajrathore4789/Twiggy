import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { loadUser } from '../../middleware/user.js';
import { ALLERGENS } from '../auth/user.model.js';
import { viewCart, setItem, clearCart } from './cart.service.js';

export const itemSchema = z.object({
  dishId: z.string().max(10),
  qty: z.number().int().min(0).max(20).default(1),
  excludeAllergens: z.array(z.enum(ALLERGENS)).default([]),
});

export const cartRoutes = Router();
cartRoutes.use(requireAuth, loadUser);

cartRoutes.get('/', async (req, res) => res.json(await viewCart(req.user)));
cartRoutes.put('/items', async (req, res) => {
  res.json(await setItem(req.user, itemSchema.parse(req.body)));
});
cartRoutes.delete('/', async (req, res) => {
  await clearCart(req.user);
  res.status(204).end();
});