import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import * as c from './orders.controller.js';

export const orderRoutes = Router()
  .use(requireAuth)
  .post('/', requireRole('COMMUNITY'), c.place)
  .get('/mine', requireRole('COMMUNITY'), c.mine)
  .get('/incoming', requireRole('PROVIDER'), c.incoming)
  .post('/:id/complete', requireRole('PROVIDER'), c.complete)
  .post('/:id/cancel', c.cancel);
