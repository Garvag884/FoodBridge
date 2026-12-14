/**
 * Rule-based match score (0-100) between a listing and a community account.
 * Pure functions: no database, so the rules are easy to read, test and tune.
 */
export const WEIGHTS = { distance: 35, urgency: 30, taste: 25, size: 10 };
const URGENCY_WINDOW_HOURS = 36;

/** Summarise past orders: [{ food_kind, seller_id, kg, is_veg }] */
export function profile(history) {
  if (!history.length) return null;
  const share = (key) => history.reduce((m, o) => m.set(o[key], (m.get(o[key]) ?? 0) + 1 / history.length), new Map());
  return {
    kinds: share('food_kind'),
    sellers: share('seller_id'),
    usualKg: history.reduce((sum, o) => sum + o.kg, 0) / history.length,
    vegOnly: history.length >= 3 && history.every((o) => o.is_veg),
  };
}

/** `item` uses the API shape returned by listings toDto. */
export function score(item, past, now = Date.now()) {
  const hoursLeft = Math.max(0, (Date.parse(item.expiresAt) - now) / 3600_000);
  const distance = item.distanceKm === null ? 0.5 : 1 / (1 + item.distanceKm / 3);
  const urgency = 1 - Math.min(hoursLeft, URGENCY_WINDOW_HOURS) / URGENCY_WINDOW_HOURS;
  const kind = past?.kinds.get(item.foodKind) ?? 0;
  const seller = past?.sellers.get(item.providerId) ?? 0;
  const taste = past ? Math.min(1, kind * 0.7 + seller * 0.6) : 0.5;
  const size = past ? Math.min(1, (item.quantityAvailable * item.kgPerUnit) / past.usualKg) : 0.5;

  let total = WEIGHTS.distance * distance + WEIGHTS.urgency * urgency + WEIGHTS.taste * taste + WEIGHTS.size * size;
  if (past?.vegOnly && !item.isVeg) total *= 0.5;

  const reasons = [];
  if (item.distanceKm !== null && item.distanceKm <= 3) reasons.push(`${item.distanceKm} km away`);
  if (hoursLeft <= 8) reasons.push(hoursLeft < 1 ? 'Expires within an hour' : `Expires in ${Math.round(hoursLeft)} h`);
  if (kind >= 0.4) reasons.push(`You often take ${item.foodKind.toLowerCase()} food`);
  if (seller >= 0.4) reasons.push('A provider you have used');
  if (past && size >= 1) reasons.push('Enough for your usual order');
  return { score: Math.round(total), reasons };
}
