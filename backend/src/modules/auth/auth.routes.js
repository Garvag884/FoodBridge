import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import * as controller from './auth.controller.js';

export const authRoutes = Router()
  .post('/register', controller.register)
  .post('/login', controller.login)
  .post('/demo', controller.demo)
  .get('/me', requireAuth, controller.me);
