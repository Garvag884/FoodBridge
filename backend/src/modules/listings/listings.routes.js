import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import * as c from './listings.controller.js';

const provider = requireRole('PROVIDER');

export const listingRoutes = Router()
  .use(requireAuth)
  .get('/', c.browse)
  .get('/mine', provider, c.mine)
  .get('/:id', c.getOne)
  .post('/', provider, c.create)
  .put('/:id', provider, c.update)
  .delete('/:id', provider, c.destroy);
