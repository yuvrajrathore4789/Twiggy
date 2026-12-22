import crypto from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../../config/env.js';
import { requireAuth } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/error.js';
import { User } from './user.model.js';
import * as auth from './auth.service.js';
import { registerSchema, loginSchema, evalSchema } from './auth.schema.js';

const COOKIE = 'refresh';
const cookie = { httpOnly: true, sameSite: 'lax', secure: env.isProd, path: '/api/auth' };

async function sendLogin(res, user, status = 200) {
  const refresh = await auth.startSession(user.id);
  res.cookie(COOKIE, refresh, { ...cookie, maxAge: auth.REFRESH_MS });
  res.status(status).json({ accessToken: auth.signAccess(user.id), user: auth.publicUser(user) });
}

export const authRoutes = Router();
const limit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 50 });

authRoutes.post('/register', limit, async (req, res) => {
  await sendLogin(res, await auth.createUser(registerSchema.parse(req.body)), 201);
});

authRoutes.post('/login', limit, async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  await sendLogin(res, await auth.checkCredentials(email, password));
});

authRoutes.post('/refresh', async (req, res) => {
  const { userId, refreshToken } = await auth.rotateSession(req.cookies[COOKIE]);
  const user = await User.findById(userId);
  if (!user) throw new HttpError(401, 'Please log in');
  res.cookie(COOKIE, refreshToken, { ...cookie, maxAge: auth.REFRESH_MS });
  res.json({ accessToken: auth.signAccess(userId), user: auth.publicUser(user) });
});

authRoutes.post('/logout', async (req, res) => {
  await auth.endSession(req.cookies[COOKIE]);
  res.clearCookie(COOKIE, cookie).status(204).end();
});

authRoutes.get('/me', requireAuth, async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) throw new HttpError(401, 'Not authenticated');
  res.json({ user: auth.publicUser(user) });
});

authRoutes.post('/mcp-token', requireAuth, async (req, res) => {
  res.json({ token: await auth.issueMcpToken(req.userId) });
});

// Contract used by the judges' tests: a fresh user per call
export const evalRoutes = Router();
evalRoutes.post('/token', rateLimit({ windowMs: 60 * 1000, limit: 100 }), async (req, res) => {
  const profile = evalSchema.parse(req.body);
  const user = await auth.createUser({
    ...profile,
    email: `eval-${crypto.randomUUID()}@eval.local`,
    password: crypto.randomBytes(24).toString('hex'),
  });
  res.json({ token: await auth.issueMcpToken(user.id) });
});
