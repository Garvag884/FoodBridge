import { db, transaction } from '../../db/database.js';
import { CATEGORIES, FOOD_KINDS, MODES, UNITS } from '../../config/constants.js';
import { badRequest, conflict, forbidden, notFound } from '../../utils/errors.js';
import { isoDate, number, oneOf, text } from '../../utils/validate.js';
import { distanceKm } from '../../utils/geo.js';
import { withMatches } from '../matching/matching.service.js';
import * as repo from './listings.repository.js';
import { refreshStatus } from './listings.status.js';

const HOUR = 3600_000;

/** Map pin. Household locations are blurred to about 1 km for everyone but the owner. */
function mapLocation(row, viewer) {
  if (row.lat === null || row.lng === null) return null;
  const approximate = row.provider_subtype === 'HOUSEHOLD' && viewer.id !== row.provider_id;
  const blur = (v) => (approximate ? Math.round(v * 100) / 100 : v);
  return { lat: blur(row.lat), lng: blur(row.lng), approximate };
}

/** Database row -> API shape. Street address and phone are only shared after an order. */
export const toDto = (row, viewer) => ({
  id: row.id, providerId: row.provider_id, providerName: row.org_name, providerType: row.provider_subtype,
  providerVerified: Boolean(row.verified), area: row.area, distanceKm: distanceKm(viewer, row),
  location: mapLocation(row, viewer),
  title: row.title, description: row.description, category: row.category, foodKind: row.food_kind,
  isVeg: Boolean(row.is_veg), allergens: row.allergens, mode: row.mode, price: row.price, unit: row.unit,
  kgPerUnit: row.kg_per_unit, mealsPerUnit: row.meals_per_unit, quantityTotal: row.quantity_total,
  quantityAvailable: row.quantity_available, preparedAt: row.prepared_at, expiresAt: row.expires_at,
  status: row.status,
});

/** Validates a create/update payload and returns column values. */
function parse(body) {
  const category = oneOf(body.category, CATEGORIES, 'Category');
  const foodKind = oneOf(body.foodKind, FOOD_KINDS, 'Food type');
  const mode = oneOf(body.mode, MODES, 'Mode');
  const preparedAt = isoDate(body.preparedAt, 'Prepared / packed time');
  const expiresAt = isoDate(body.expiresAt, 'Best-before time');
  const prepared = Date.parse(preparedAt);
  const expires = Date.parse(expiresAt);
  if (prepared > Date.now() + 5 * 60_000) throw badRequest('Prepared / packed time cannot be in the future');
  if (expires <= Date.now()) throw badRequest('Best-before must be in the future');
  if (expires > Date.now() + 36 * HOUR) throw badRequest('Best-before cannot be more than 36 hours away');
  if (expires <= prepared) throw badRequest('Best-before must be after the prepared time');
  if (body.safetyConfirmed !== true) throw badRequest('Confirm that the food is safe to eat');
  return {
    title: text(body.title, 'Title', { max: 80 }),
    description: text(body.description, 'Description', { required: false, max: 500 }),
    category,
    food_kind: foodKind,
    is_veg: body.isVeg ? 1 : 0,
    allergens: text(body.allergens, 'Allergens', { required: false }),
    mode,
    price: mode === 'DONATE' ? 0 : number(body.price, 'Price', { min: 1, integer: true }),
    unit: oneOf(body.unit, UNITS, 'Unit'),
    kg_per_unit: number(body.kgPerUnit, 'Weight per unit (kg)', { min: 0.01, max: 100 }),
    meals_per_unit: number(body.mealsPerUnit, 'Meals per unit', { min: 0, max: 500 }),
    quantity_total: number(body.quantity, 'Quantity', { min: 1, max: 10000, integer: true }),
    prepared_at: preparedAt,
    expires_at: expiresAt,
  };
}

async function ownedListing(id, user) {
  const row = await repo.findById(id);
  if (!row) throw notFound('Listing not found');
  if (row.provider_id !== user.id) throw forbidden('This listing belongs to another provider');
  return row;
}

const countOrders = async (id, extra = '') =>
  (await db.prepare(`SELECT COUNT(*) AS n FROM orders WHERE listing_id = ? ${extra}`).get(id)).n;

export async function browse(query, viewer) {
  const filters = {
    category: query.category ? oneOf(query.category, CATEGORIES, 'category') : undefined,
    foodKind: query.foodKind ? oneOf(query.foodKind, FOOD_KINDS, 'foodKind') : undefined,
    mode: query.mode ? oneOf(query.mode, MODES, 'mode') : undefined,
    maxPrice: query.maxPrice ? number(query.maxPrice, 'maxPrice') : undefined,
    veg: query.veg === 'true',
    q: query.q ? String(query.q).trim().toLowerCase() : '',
  };
  let items = (await repo.findAvailable(filters)).map((r) => toDto(r, viewer));
  if (viewer.role === 'COMMUNITY') items = await withMatches(items, viewer);
  if (query.sort === 'match') items.sort((a, b) => (b.match?.score ?? 0) - (a.match?.score ?? 0));
  if (query.sort === 'distance') items.sort((a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9));
  if (query.sort === 'price') items.sort((a, b) => a.price - b.price);
  return items;
}

export const mine = async (user) => (await repo.findByProvider(user.id)).map((r) => toDto(r, user));

export async function getOne(id, viewer) {
  const row = await repo.findById(id);
  if (!row) throw notFound('Listing not found');
  return toDto(row, viewer);
}

export async function create(body, user) {
  const data = parse(body);
  const id = await repo.insert(user.id, { ...data, quantity_available: data.quantity_total });
  return getOne(id, user);
}

export async function update(id, body, user) {
  return transaction(async () => {
    const current = await ownedListing(id, user);
    if (current.status === 'COMPLETED' || current.status === 'EXPIRED') {
      throw conflict('Closed listings cannot be edited. Post a new one instead.');
    }
    const data = parse(body);
    const taken = current.quantity_total - current.quantity_available;
    if (data.quantity_total < taken) throw conflict(`${taken} ${current.unit} are already claimed`);
    if (data.unit !== current.unit && await countOrders(id) > 0) throw conflict('Unit cannot change after orders exist');
    await repo.update(id, { ...data, quantity_available: data.quantity_total - taken });
    await refreshStatus(id);
    return getOne(id, user);
  });
}

/** Deletes an untouched listing; one with order history is withdrawn so records survive. */
export function destroy(id, user) {
  return transaction(async () => {
    await ownedListing(id, user);
    if (await countOrders(id, "AND status = 'RESERVED'") > 0) {
      throw conflict('Pickups are pending. Complete them before removing this listing.');
    }
    if (await countOrders(id) === 0) {
      await repo.remove(id);
      return { result: 'deleted' };
    }
    await repo.withdraw(id);
    await refreshStatus(id);
    return { result: 'withdrawn' };
  });
}
