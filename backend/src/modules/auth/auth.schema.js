import { z } from 'zod';
import { DIETS, ALLERGENS, CITIES } from './user.model.js';

const profile = {
  diet: z.enum(DIETS),
  allergens: z.array(z.enum(ALLERGENS)).default([]),
  city: z.enum(CITIES),
  budget: z.number().positive().default(500),
};

export const registerSchema = z.object({
  email: z.email(),
  password: z.string().min(8).max(72),
  address: z.string().max(200).default(''),
  ...profile,
});

export const loginSchema = z.object({ email: z.email(), password: z.string().min(1) });

export const evalSchema = z.object(profile);
