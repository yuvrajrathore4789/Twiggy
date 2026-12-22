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

export const app = express();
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
app.all('/mcp', requireMcpAuth, loadUser, mcpRoute);

app.use(errorHandler);