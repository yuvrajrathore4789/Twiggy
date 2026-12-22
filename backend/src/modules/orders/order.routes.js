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

// Pushes order status to the web app. Declared before /:id so "stream" is not read as an id.
orderRoutes.get('/stream', async (req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
  const send = async () => {
    try {
      const data = { orders: await orders.listOrders(req.user) };
      res.write(`event: orders\ndata: ${JSON.stringify(data)}\n\n`);
    } catch (err) {
      console.error(err);
      res.end();
    }
  };
  await send();
  const timer = setInterval(send, 5000);
  const limit = setTimeout(() => res.end(), 10 * 60 * 1000); // the client reconnects
  res.on('close', () => { clearInterval(timer); clearTimeout(limit); });
});
orderRoutes.get('/:id', async (req, res) => {
  res.json(await orders.trackOrder(req.user, req.params.id));
});
orderRoutes.post('/:id/cancel', async (req, res) => {
  res.json(await orders.cancelOrder(req.user, req.params.id));
});