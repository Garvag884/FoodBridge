import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { impact, monthlyGoal, setMonthlyGoal } from './impact.service.js';
import { badRequest } from '../../utils/errors.js';

function dateParam(value, fallback, field) {
  if (!value) return fallback;
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : null;
  if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw badRequest(`${field} must be a valid YYYY-MM-DD date`);
  }
  return value;
}

function options(query) {
  const period = query.period === 'month' ? 'month' : 'week';
  const today = new Date().toISOString().slice(0, 10);
  const fallbackStart = new Date(`${today}T00:00:00Z`);
  if (period === 'month') fallbackStart.setUTCMonth(fallbackStart.getUTCMonth() - 5, 1);
  else fallbackStart.setUTCDate(fallbackStart.getUTCDate() - 49);
  const from = dateParam(query.from, fallbackStart.toISOString().slice(0, 10), 'from');
  const to = dateParam(query.to, today, 'to');
  if (from > to) throw badRequest('from must be on or before to');
  if (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`) > 366 * 3 * 86400000) {
    throw badRequest('Date range cannot exceed three years');
  }
  return { period, from, to };
}

export const impactRoutes = Router()
  .get('/platform', async (req, res) => res.json({ impact: await impact(undefined, options(req.query)) }))
  .get('/me', requireAuth, async (req, res) => res.json({ impact: await impact(req.user, options(req.query)) }))
  .get('/goal', requireAuth, async (req, res) => res.json({ goal: await monthlyGoal(req.user) }))
  .put('/goal', requireAuth, async (req, res) => res.json({ goal: await setMonthlyGoal(req.user, req.body) }));
