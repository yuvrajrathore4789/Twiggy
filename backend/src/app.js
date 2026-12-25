import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import { authRoutes, evalRoutes } from './modules/auth/auth.routes.js';
import { profileRoutes } from './modules/profile/profile.routes.js';
import { catalogRoutes } from './modules/catalog/catalog.routes.js';
import { cartRoutes } from './modules/cart/cart.routes.js';
import { orderRoutes } from './modules/orders/order.routes.js';
import { requireMcpAuth } from './middleware/auth.js';
import { loadUser } from './middleware/user.js';
import { mcpRoute } from './modules/mcp/server.js';
import { errorHandler } from './middleware/error.js';
import { chatRoutes } from './modules/agent/chat.routes.js';
import { groupRoutes } from './modules/group/group.routes.js';

export const app = express();
app.set('trust proxy', 1); // the host runs behind a proxy; needed for correct rate limiting
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.get('/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/eval', evalRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/restaurants', catalogRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/group', groupRoutes);
app.all('/mcp', requireMcpAuth, loadUser, mcpRoute);

// In production, serve the built React app from the same origin
const dist = fileURLToPath(new URL('../../frontend/dist/', import.meta.url));
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get('/{*path}', (req, res, next) =>
    req.path.startsWith('/api') ? next() : res.sendFile('index.html', { root: dist })
  );
}

app.use(errorHandler);