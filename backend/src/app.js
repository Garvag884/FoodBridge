import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { env } from './config/env.js';
import { errorHandler } from './middleware/error.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { listingRoutes } from './modules/listings/listings.routes.js';
import { expireStale } from './modules/listings/listings.status.js';
import { orderRoutes } from './modules/orders/orders.routes.js';
import { impactRoutes } from './modules/impact/impact.routes.js';
import { sendExpiryAlerts } from './modules/notifications/expiry-alerts.js';
import { notFound } from './utils/errors.js';

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '50kb' }));
  app.use((req, _res, next) => { req.body ??= {}; next(); });

  app.use('/api', async (_req, _res, next) => {
    await expireStale();
    const alerts = sendExpiryAlerts().catch((error) => console.error('Expiry alerts failed:', error.message));
    if (process.env.VERCEL) await alerts; // no background work on serverless
    next();
  });
  app.use('/api/auth', authRoutes);
  app.use('/api/listings', listingRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/impact', impactRoutes);
  app.use('/api', (_req, _res, next) => next(notFound('Unknown API route')));

  // In production the API also serves the built React app.
  if (fs.existsSync(env.frontendDist)) {
    app.use(express.static(env.frontendDist));
    app.get('/{*splat}', (_req, res) => res.sendFile(path.join(env.frontendDist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
