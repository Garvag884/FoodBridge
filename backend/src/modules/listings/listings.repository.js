import { db } from '../../db/database.js';

const SELECT = `
  SELECT l.*, u.org_name, u.subtype AS provider_subtype, u.area, u.lat, u.lng, u.verified
  FROM listings l JOIN users u ON u.id = l.provider_id`;

export const findById = (id) => db.prepare(`${SELECT} WHERE l.id = ?`).get(id);
export const findByProvider = (providerId) =>
  db.prepare(`${SELECT} WHERE l.provider_id = ? ORDER BY l.created_at DESC, l.id DESC`).all(providerId);

/** Listings that can be claimed or bought right now. Filter values are always bound parameters. */
export function findAvailable(f) {
  const where = ["l.status = 'AVAILABLE'", 'l.expires_at > ?'];
  const params = [new Date().toISOString()];
  const add = (clause, ...values) => { where.push(clause); params.push(...values); };
  if (f.category) add('l.category = ?', f.category);
  if (f.foodKind) add('l.food_kind = ?', f.foodKind);
  if (f.mode) add('l.mode = ?', f.mode);
  if (f.maxPrice !== undefined) add('l.price <= ?', f.maxPrice);
  if (f.veg) add('l.is_veg = 1');
  if (f.q) add('(instr(lower(l.title), ?) > 0 OR instr(lower(u.org_name), ?) > 0)', f.q, f.q);
  return db.prepare(`${SELECT} WHERE ${where.join(' AND ')} ORDER BY l.expires_at`).all(...params);
}

const COLUMNS = ['title', 'description', 'category', 'food_kind', 'is_veg', 'allergens', 'mode', 'price', 'unit',
  'kg_per_unit', 'meals_per_unit', 'quantity_total', 'quantity_available', 'prepared_at', 'expires_at'];

export async function insert(providerId, data) {
  const { lastInsertRowid } = await db
    .prepare(`INSERT INTO listings (provider_id, created_at, ${COLUMNS.join(', ')})
              VALUES (?, ?, ${COLUMNS.map(() => '?').join(', ')})`)
    .run(providerId, new Date().toISOString(), ...COLUMNS.map((c) => data[c]));
  return Number(lastInsertRowid);
}

export function update(id, data) {
  return db.prepare(`UPDATE listings SET ${COLUMNS.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`)
    .run(...COLUMNS.map((c) => data[c]), id);
}

export const remove = (id) => db.prepare('DELETE FROM listings WHERE id = ?').run(id);
export const withdraw = (id) =>
  db.prepare("UPDATE listings SET status = 'EXPIRED', expires_at = ? WHERE id = ?").run(new Date().toISOString(), id);
