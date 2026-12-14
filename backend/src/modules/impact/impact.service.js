import { db } from '../../db/database.js';
import { number } from '../../utils/validate.js';

const round = (n) => Math.round((n ?? 0) * 10) / 10;
// EPA WARM v16 source reduction factor for mixed food waste: 3.66 MTCO2e/short ton.
// Converted to kg/kg (3,660 / 907.18474) and rounded. This is a US weighted benchmark.
const CO2E_KG_PER_FOOD_KG = 4.03;

async function impactSeries(user, period, from, to) {
  const column = user?.role === 'PROVIDER' ? 'seller_id' : 'buyer_id';
  const bucket = period === 'month' ? "strftime('%Y-%m-01', completed_at)" : "date(completed_at, 'weekday 0', '-6 days')";
  const rows = await db.prepare(`
    SELECT ${bucket} AS "bucketStart", SUM(kg) AS kg
    FROM orders
    WHERE status = 'COMPLETED' AND completed_at IS NOT NULL AND date(completed_at) >= ? AND date(completed_at) <= ? ${user ? `AND ${column} = ?` : ''}
    GROUP BY ${bucket}
  `).all(from, to, ...(user ? [user.id] : []));
  const totals = new Map(rows.map((row) => [row.bucketStart, Number(row.kg) || 0]));
  const start = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  const cursor = new Date(start);
  if (period === 'month') cursor.setUTCDate(1);
  else cursor.setUTCDate(cursor.getUTCDate() - ((cursor.getUTCDay() + 6) % 7));
  const result = [];
  while (cursor <= end) {
    const bucketStart = cursor.toISOString().slice(0, 10);
    const foodSavedKg = round(totals.get(bucketStart));
    result.push({ bucketStart, foodSavedKg, co2AvoidedKg: round(foodSavedKg * CO2E_KG_PER_FOOD_KG) });
    if (period === 'month') cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    else cursor.setUTCDate(cursor.getUTCDate() + 7);
  }
  return result;
}

/**
 * Aggregates for the whole platform, or for one provider / community account.
 *   listed        everything ever posted
 *   recovered     claimed or bought (pickup pending or done)
 *   redistributed actually handed over (completed pickups)
 */
export async function impact(user, options = {}) {
  const column = user?.role === 'PROVIDER' ? 'seller_id' : 'buyer_id';
  const scope = user ? [user.id] : [];
  const orders = await db.prepare(`
    SELECT
      SUM(CASE WHEN status IN ('RESERVED','COMPLETED') THEN kg END)    AS "recoveredKg",
      SUM(CASE WHEN status IN ('RESERVED','COMPLETED') THEN meals END) AS "recoveredMeals",
      SUM(CASE WHEN status = 'COMPLETED' THEN kg END)                  AS "redistributedKg",
      SUM(CASE WHEN status = 'COMPLETED' THEN meals END)               AS "redistributedMeals",
      COUNT(CASE WHEN status = 'COMPLETED' THEN 1 END)                 AS "completedPickups",
      COUNT(CASE WHEN status = 'RESERVED' THEN 1 END)                  AS "activeMatches",
      SUM(CASE WHEN status = 'COMPLETED' THEN amount END)              AS "amountRupees"
    FROM orders ${user ? `WHERE ${column} = ?` : ''}`).get(...scope);

  const result = Object.fromEntries(Object.entries(orders).map(([k, v]) => [k, round(v)]));
  if (user?.role !== 'COMMUNITY') {
    const listed = await db.prepare(`
      SELECT SUM(quantity_total * kg_per_unit) AS kg, SUM(quantity_total * meals_per_unit) AS meals, COUNT(*) AS n,
             SUM(CASE WHEN status = 'AVAILABLE' THEN 1 ELSE 0 END) AS "open"
      FROM listings ${user ? 'WHERE provider_id = ?' : ''}`).get(...scope);
    Object.assign(result, {
      listedKg: round(listed.kg), listedMeals: round(listed.meals),
      totalListings: listed.n, openListings: listed.open ?? 0,
    });
  }
  const period = options.period === 'month' ? 'month' : 'week';
  const today = new Date().toISOString().slice(0, 10);
  const defaultFrom = new Date(`${today}T00:00:00Z`);
  if (period === 'month') defaultFrom.setUTCMonth(defaultFrom.getUTCMonth() - 5, 1);
  else defaultFrom.setUTCDate(defaultFrom.getUTCDate() - 7 * 7);
  const from = options.from ?? defaultFrom.toISOString().slice(0, 10);
  const to = options.to ?? today;
  result.series = await impactSeries(user, period, from, to);
  result.period = period;
  return result;
}

export async function monthlyGoal(user) {
  const month = new Date().toISOString().slice(0, 7);
  const target = await db.prepare('SELECT target_kg FROM impact_goals WHERE user_id = ? AND month = ?').get(user.id, month);
  const start = `${month}-01`;
  const endDate = new Date(`${start}T00:00:00Z`);
  endDate.setUTCMonth(endDate.getUTCMonth() + 1);
  const saved = (await db.prepare(`SELECT SUM(kg) AS kg FROM orders WHERE status = 'COMPLETED'
    AND date(completed_at) >= ? AND date(completed_at) < ? AND ${user.role === 'PROVIDER' ? 'seller_id' : 'buyer_id'} = ?`)
    .get(start, endDate.toISOString().slice(0, 10), user.id)).kg;
  return { month, targetKg: target?.target_kg ?? null, foodSavedKg: round(saved), progressPercent: target?.target_kg ? Math.min(100, Math.round(saved / target.target_kg * 100)) : 0 };
}

export async function setMonthlyGoal(user, body) {
  const targetKg = number(body.targetKg, 'Monthly food recovery goal (kg)', { min: 0.1, max: 100000 });
  const month = new Date().toISOString().slice(0, 7);
  await db.prepare(`INSERT INTO impact_goals (user_id, month, target_kg, updated_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id, month) DO UPDATE SET target_kg = excluded.target_kg, updated_at = excluded.updated_at`)
    .run(user.id, month, targetKg, new Date().toISOString());
  return monthlyGoal(user);
}
