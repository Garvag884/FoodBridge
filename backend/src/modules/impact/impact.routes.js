import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { impact } from './impact.service.js';

export const impactRoutes = Router()
  .get('/platform', (_req, res) => res.json({ impact: impact() }))
  .get('/me', requireAuth, (req, res) => res.json({ impact: impact(req.user) }));
