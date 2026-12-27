import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { loadUser } from '../../middleware/user.js';
import * as groups from './group.service.js';

export const groupRoutes = Router();
groupRoutes.use(requireAuth, loadUser);

groupRoutes.post('/', async (req, res) => {
  res.status(201).json(await groups.createGroup(req.user, z.string().parse(req.body.restaurantId)));
});
groupRoutes.get('/', async (req, res) => res.json({ groups: await groups.listGroups(req.user) }));
groupRoutes.get('/:code', async (req, res) => res.json(await groups.viewGroup(req.user, req.params.code)));
groupRoutes.put('/:code/items', async (req, res) => {
  const { dishId, qty } = z.object({ dishId: z.string(), qty: z.number().int().min(0).max(20) }).parse(req.body);
  res.json(await groups.setGroupItem(req.user, req.params.code, dishId, qty));
});
groupRoutes.post('/:code/preview', async (req, res) => {
  res.json(await groups.previewGroup(req.user, req.params.code, req.body?.confirmHighValue === true));
});
groupRoutes.post('/:code/place', async (req, res) => {
  res.json(await groups.placeGroup(req.user, req.params.code, String(req.body.confirmationId)));
});

groupRoutes.post('/:code/ready', async (req, res) => {
  res.json(await groups.setReady(req.user, req.params.code, req.body?.ready === true));
});
groupRoutes.post('/:code/lock', async (req, res) => {
  res.json(await groups.setLock(req.user, req.params.code, req.body?.locked === true));
});