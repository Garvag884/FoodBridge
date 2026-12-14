import { db } from '../../db/database.js';

const SELECT = `
  SELECT o.*, l.title, l.unit, l.category, l.expires_at,
         s.org_name AS seller_name, s.address AS seller_address, s.phone AS seller_phone,
         s.area AS seller_area, s.lat AS seller_lat, s.lng AS seller_lng,
         b.org_name AS buyer_name, b.phone AS buyer_phone
  FROM orders o
  JOIN listings l ON l.id = o.listing_id
  JOIN users s ON s.id = o.seller_id
  JOIN users b ON b.id = o.buyer_id`;

export const findById = (id) => db.prepare(`${SELECT} WHERE o.id = ?`).get(id);
export const findByBuyer = (id) => db.prepare(`${SELECT} WHERE o.buyer_id = ? ORDER BY o.id DESC`).all(id);
export const findBySeller = (id) => db.prepare(`${SELECT} WHERE o.seller_id = ? ORDER BY o.id DESC`).all(id);

export async function insert(o) {
  const { lastInsertRowid } = await db
    .prepare(`INSERT INTO orders (listing_id, buyer_id, seller_id, type, quantity, unit_price, amount, kg, meals, pickup_code, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(o.listingId, o.buyerId, o.sellerId, o.type, o.quantity, o.unitPrice, o.amount, o.kg, o.meals,
      o.pickupCode, new Date().toISOString());
  return Number(lastInsertRowid);
}

/** Conditional decrement: changes 0 rows if stock or time has run out. */
export const takeStock = (listingId, quantity) =>
  db.prepare(`UPDATE listings SET quantity_available = quantity_available - ?
              WHERE id = ? AND status = 'AVAILABLE' AND quantity_available >= ? AND expires_at > ?`)
    .run(quantity, listingId, quantity, new Date().toISOString());

export const returnStock = (listingId, quantity) =>
  db.prepare('UPDATE listings SET quantity_available = quantity_available + ? WHERE id = ?').run(quantity, listingId);

export const setStatus = (id, status) =>
  db.prepare("UPDATE orders SET status = ?, completed_at = ? WHERE id = ? AND status = 'RESERVED'")
    .run(status, status === 'COMPLETED' ? new Date().toISOString() : null, id);
