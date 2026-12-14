import { db } from '../../db/database.js';
import { profile, score } from './matching.score.js';

/** Past orders that show what an account likes (cancelled ones do not count). */
const history = (buyerId) => db.prepare(`
  SELECT l.food_kind, l.is_veg, o.seller_id, o.kg
  FROM orders o JOIN listings l ON l.id = o.listing_id
  WHERE o.buyer_id = ? AND o.status <> 'CANCELLED'
  ORDER BY o.id DESC LIMIT 50`).all(buyerId);

/** Adds `match: { score, reasons }` to each listing for this community account. */
export async function withMatches(items, user) {
  const past = profile(await history(user.id));
  return items.map((item) => ({ ...item, match: score(item, past) }));
}
