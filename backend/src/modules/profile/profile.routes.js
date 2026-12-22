import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/error.js';
import { User, DIETS, ALLERGENS, CITIES } from '../auth/user.model.js';
import { publicUser } from '../auth/auth.service.js';

// No defaults here: a partial update must never reset allergies
const updateSchema = z
  .object({
    diet: z.enum(DIETS),
    allergens: z.array(z.enum(ALLERGENS)),
    city: z.enum(CITIES),
    address: z.string().max(200),
    budget: z.number().positive(),
    location: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }),
  })
  .partial()
  .strict();

const send = (res, user) => {
  if (!user) throw new HttpError(401, 'Not authenticated');
  res.json({ user: { ...publicUser(user), location: user.location } });
};

export const profileRoutes = Router();
profileRoutes.use(requireAuth);

profileRoutes.get('/', async (req, res) => send(res, await User.findById(req.userId)));

profileRoutes.put('/', async (req, res) => {
  const update = updateSchema.parse(req.body);
  send(res, await User.findByIdAndUpdate(req.userId, update, { returnDocument: 'after' }));
});