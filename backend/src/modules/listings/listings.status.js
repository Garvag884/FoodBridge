import { db } from '../../db/database.js';

/**
 * Single source of truth for listing status:
 *   AVAILABLE  stock left and before best-before
 *   RESERVED   no stock left, at least one pickup still pending
 *   COMPLETED  no stock left, every order picked up
 *   EXPIRED    best-before passed (or withdrawn) with food not redistributed
 */
export async function refreshStatus(listingId) {
  const l = await db.prepare('SELECT quantity_available, expires_at FROM listings WHERE id = ?').get(listingId);
  const count = async (status) =>
    (await db.prepare('SELECT COUNT(*) AS n FROM orders WHERE listing_id = ? AND status = ?').get(listingId, status)).n;
  const expired = l.expires_at <= new Date().toISOString();
  let status;
  if (l.quantity_available > 0) status = expired ? 'EXPIRED' : 'AVAILABLE';
  else if (await count('RESERVED') > 0) status = 'RESERVED';
  else status = (await count('COMPLETED')) > 0 ? 'COMPLETED' : 'EXPIRED';
  await db.prepare('UPDATE listings SET status = ? WHERE id = ?').run(status, listingId);
}

/** Lazy sweep, run before every API request: lapse overdue reservations and listings. */
export async function expireStale() {
  const now = new Date().toISOString();
  const overdue = await db.prepare(`
    SELECT DISTINCT l.id FROM listings l LEFT JOIN orders o ON o.listing_id = l.id AND o.status = 'RESERVED'
    WHERE l.expires_at <= ? AND (l.status = 'AVAILABLE' OR o.id IS NOT NULL)`).all(now);
  for (const { id } of overdue) {
    await db.prepare("UPDATE orders SET status = 'EXPIRED' WHERE listing_id = ? AND status = 'RESERVED'").run(id);
    await refreshStatus(id);
  }
}
