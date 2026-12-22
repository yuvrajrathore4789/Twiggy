import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/error.js';
import { User, ALLERGENS } from '../auth/user.model.js';
import { searchRestaurants, getMenu } from './search.service.js';

const allergenList = z
  .string()
  .transform((s) => s.split(','))
  .pipe(z.array(z.enum(ALLERGENS)))
  .optional();
const num = z.coerce.number().nonnegative().optional();

const searchSchema = z.object({
  query: z.string().max(60).optional(),
  cuisine: z.string().max(40).optional(),
  veg: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  maxPrice: num,
  minRating: num,
  maxEtaMin: num,
  minSpice: num,
  excludeAllergens: allergenList,
});

async function currentUser(req) {
  const user = await User.findById(req.userId).lean();
  if (!user) throw new HttpError(401, 'Not authenticated');
  return user;
}

export const catalogRoutes = Router();
catalogRoutes.use(requireAuth);

catalogRoutes.get('/', async (req, res) => {
  const filters = searchSchema.parse(req.query);
  res.json({ restaurants: await searchRestaurants(await currentUser(req), filters) });
});

catalogRoutes.get('/:id/menu', async (req, res) => {
  const extra = allergenList.parse(req.query.excludeAllergens);
  res.json(await getMenu(await currentUser(req), req.params.id, extra));
});