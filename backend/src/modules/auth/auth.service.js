import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { isValidObjectId } from 'mongoose';
import { env } from '../../config/env.js';
import { HttpError } from '../../middleware/error.js';
import { User } from './user.model.js';
import { Session } from './session.model.js';

export const REFRESH_MS = 7 * 24 * 60 * 60 * 1000;
const random = () => crypto.randomBytes(32).toString('hex');
const sha = (v) => crypto.createHash('sha256').update(v).digest('hex');

export const signAccess = (userId) =>
  jwt.sign({ sub: String(userId) }, env.jwtSecret, { expiresIn: '15m' });

export function verifyAccess(token) {
  try {
    return jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] }).sub;
  } catch {
    return null;
  }
}

export async function createUser({ password, ...data }) {
  return User.create({ ...data, passwordHash: await bcrypt.hash(password, 10) });
}

export async function checkCredentials(email, password) {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, 'Wrong email or password');
  }
  return user;
}

export async function startSession(userId) {
  const secret = random();
  const session = await Session.create({
    userId,
    tokenHash: sha(secret),
    expiresAt: new Date(Date.now() + REFRESH_MS),
  });
  return `${session.id}.${secret}`;
}

// Rotation: each refresh token works once. Reusing an old one ends the session.
export async function rotateSession(token = '') {
  const [id, secret] = token.split('.');
  if (!isValidObjectId(id) || !secret) throw new HttpError(401, 'Please log in');

  const next = random();
  const session = await Session.findOneAndUpdate(
    { _id: id, tokenHash: sha(secret), expiresAt: { $gt: new Date() } },
    { tokenHash: sha(next), expiresAt: new Date(Date.now() + REFRESH_MS) }
  );
  if (!session) {
    await Session.deleteOne({ _id: id });
    throw new HttpError(401, 'Please log in');
  }
  return { userId: session.userId, refreshToken: `${id}.${next}` };
}

export async function endSession(token = '') {
  const [id, secret] = token.split('.');
  if (isValidObjectId(id) && secret) await Session.deleteOne({ _id: id, tokenHash: sha(secret) });
}

export async function issueMcpToken(userId) {
  const token = `tw_${random()}`;
  await User.updateOne({ _id: userId }, { mcpTokenHash: sha(token) });
  return token;
}

export const findByMcpToken = async (token) =>
  token?.startsWith('tw_') ? User.findOne({ mcpTokenHash: sha(token) }) : null;

export const publicUser = (u) => ({
  id: u.id, email: u.email, diet: u.diet, allergens: u.allergens,
  city: u.city, address: u.address, budget: u.budget,
});
