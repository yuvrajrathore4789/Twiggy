import { HttpError } from './error.js';
import { verifyAccess, findByMcpToken } from '../modules/auth/auth.service.js';

const bearer = (req) => req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];

// Web app routes: short-lived access token only
export async function requireAuth(req, res, next) {
  const id = verifyAccess(bearer(req));
  if (!id) throw new HttpError(401, 'Not authenticated');
  req.userId = id;
  next();
}

// MCP route (module 4): long-lived MCP token, or an access token for Genie
export async function requireMcpAuth(req, res, next) {
  const token = bearer(req);
  const id = verifyAccess(token) || (await findByMcpToken(token))?.id;
  if (!id) throw new HttpError(401, 'Invalid token');
  req.userId = id;
  next();
}
