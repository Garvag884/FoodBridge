import { badRequest } from './errors.js';

export function text(value, field, { required = true, max = 200 } = {}) {
  const v = typeof value === 'string' ? value.trim() : '';
  if (!v && required) throw badRequest(`${field} is required`);
  if (v.length > max) throw badRequest(`${field} must be at most ${max} characters`);
  return v;
}

export function oneOf(value, allowed, field) {
  if (!allowed.includes(value)) throw badRequest(`${field} must be one of: ${allowed.join(', ')}`);
  return value;
}

export function number(value, field, { min = 0, max = 100000, integer = false } = {}) {
  const n = typeof value === 'number' || (typeof value === 'string' && value.trim()) ? Number(value) : NaN;
  if (!Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n))) {
    throw badRequest(`${field} must be ${integer ? 'a whole number' : 'a number'} from ${min} to ${max}`);
  }
  return n;
}

export function isoDate(value, field) {
  const d = new Date(value);
  if (!value || Number.isNaN(d.getTime())) throw badRequest(`${field} must be a valid date and time`);
  return d.toISOString();
}
