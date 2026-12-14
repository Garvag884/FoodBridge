import { db } from '../../db/database.js';

const round = (n) => Math.round((n ?? 0) * 10) / 10;
const CO2_KG_PER_FOOD_KG = 2.5;

function weeklyImpact(user) {
  const column = user?.role === 'PROVIDER' ? 'seller_id' : 'buyer_id';
  const rows = db.prepare(`
    SELECT date(completed_at, 'weekday 0', '-6 days') AS weekStart, SUM(kg) AS kg
    FROM orders
    WHERE status = 'COMPLETED' AND completed_at IS NOT NULL ${user ? `AND ${column} = ?` : ''}
    GROUP BY date(completed_at, 'weekday 0', '-6 days')
  `).all(...(user ? [user.id] : []));
  const totals = new Map(rows.map((row) => [row.weekStart, Number(row.kg) || 0]));
  const monday = new Date();
  monday.setUTCHours(0, 0, 0, 0);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return Array.from({ length: 8 }, (_, index) => {
    const start = new Date(monday);
    start.setUTCDate(start.getUTCDate() - (7 - index) * 7);
    const weekStart = start.toISOString().slice(0, 10);
    const foodSavedKg = round(totals.get(weekStart));
    return { weekStart, foodSavedKg, co2AvoidedKg: round(foodSavedKg * CO2_KG_PER_FOOD_KG) };
  });
}

/**
 * Aggregates for the whole platform, or for one provider / community account.
 *   listed        everything ever posted
 *   recovered     claimed or bought (pickup pending or done)
 *   redistributed actually handed over (completed pickups)
 */
export function impact(user) {
  const column = user?.role === 'PROVIDER' ? 'seller_id' : 'buyer_id';
  const scope = user ? [user.id] : [];
  const orders = db.prepare(`
    SELECT
      SUM(CASE WHEN status IN ('RESERVED','COMPLETED') THEN kg END)    AS recoveredKg,
      SUM(CASE WHEN status IN ('RESERVED','COMPLETED') THEN meals END) AS recoveredMeals,
      SUM(CASE WHEN status = 'COMPLETED' THEN kg END)                  AS redistributedKg,
      SUM(CASE WHEN status = 'COMPLETED' THEN meals END)               AS redistributedMeals,
      COUNT(CASE WHEN status = 'COMPLETED' THEN 1 END)                 AS completedPickups,
      COUNT(CASE WHEN status = 'RESERVED' THEN 1 END)                  AS activeMatches,
      SUM(CASE WHEN status = 'COMPLETED' THEN amount END)              AS amountRupees
    FROM orders ${user ? `WHERE ${column} = ?` : ''}`).get(...scope);

  const result = Object.fromEntries(Object.entries(orders).map(([k, v]) => [k, round(v)]));
  if (user?.role !== 'COMMUNITY') {
    const listed = db.prepare(`
      SELECT SUM(quantity_total * kg_per_unit) AS kg, SUM(quantity_total * meals_per_unit) AS meals, COUNT(*) AS n,
             SUM(CASE WHEN status = 'AVAILABLE' THEN 1 ELSE 0 END) AS open
      FROM listings ${user ? 'WHERE provider_id = ?' : ''}`).get(...scope);
    Object.assign(result, {
      listedKg: round(listed.kg), listedMeals: round(listed.meals),
      totalListings: listed.n, openListings: listed.open ?? 0,
    });
  }
  result.weekly = weeklyImpact(user);
  return result;
}
