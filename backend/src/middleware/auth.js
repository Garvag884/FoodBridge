import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { findById } from '../modules/auth/auth.repository.js';
import { forbidden, unauthorized } from '../utils/errors.js';

/** Verifies the Bearer token and loads the current user from the database. */
export async function requireAuth(req, _res, next) {
  const token = req.headers.authorization?.replace(/^Bearer /, '');
  if (!token) return next(unauthorized());
  try {
    const { sub } = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    req.user = await findById(Number(sub));
  } catch {
    return next(unauthorized('Session expired, please sign in again'));
  }
  return req.user ? next() : next(unauthorized());
}

/** Role guard. The role is read from the database, never from the request. */
export const requireRole = (...roles) => (req, _res, next) =>
  roles.includes(req.user.role) ? next() : next(forbidden(`Only ${roles.join('/')} accounts can do this`));
