import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { loadUser } from '../../middleware/user.js';
import * as orders from './order.service.js';

const previewSchema = z.object({
  confirmHighValue: z.boolean().default(false),
  maxTotal: z.number().positive().optional(),
});
const placeSchema = z.object({ confirmationId: z.string() });

export const orderRoutes = Router();
orderRoutes.use(requireAuth, loadUser);

orderRoutes.post('/preview', async (req, res) => {
  res.json(await orders.previewOrder(req.user, previewSchema.parse(req.body ?? {})));
});
orderRoutes.post('/', async (req, res) => {
  const { confirmationId } = placeSchema.parse(req.body);
  res.status(201).json(await orders.placeOrder(req.user, confirmationId));
});
orderRoutes.get('/', async (req, res) => res.json({ orders: await orders.listOrders(req.user) }));
orderRoutes.get('/:id', async (req, res) => {
  res.json(await orders.trackOrder(req.user, req.params.id));
});
orderRoutes.post('/:id/cancel', async (req, res) => {
  res.json(await orders.cancelOrder(req.user, req.params.id));
});