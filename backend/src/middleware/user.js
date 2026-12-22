import { User } from '../modules/auth/user.model.js';
import { HttpError } from './error.js';

export async function loadUser(req, res, next) {
  req.user = await User.findById(req.userId).lean();
  if (!req.user) throw new HttpError(401, 'Not authenticated');
  next();
}