import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'foodbridge-'));
process.env.DB_FILE = path.join(dir, 'test.db');
process.env.JWT_SECRET = 'test-secret';
process.env.DEMO_MODE = 'true';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? ''; // never use a real database by accident
process.env.NOTIFICATIONS = 'off'; // never send real messages from tests

const { createApp } = await import('../src/app.js');
const { reseed } = await import('../src/db/seed-data.js');
const { db } = await import('../src/db/database.js');

let server, base, seller, ngo, student;

async function call(method, url, { token, body } = {}) {
  const res = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}
const demo = async (account) => (await call('POST', '/auth/demo', { body: { account } })).body.token;
const hoursFromNow = (h) => new Date(Date.now() + h * 3600_000).toISOString();
const draft = (over = {}) => ({
  title: 'Test idli', category: 'FRESH_SURPLUS', foodKind: 'COOKED', isVeg: true, mode: 'DONATE', unit: 'servings',
  kgPerUnit: 0.3, mealsPerUnit: 1, quantity: 10, preparedAt: hoursFromNow(-1), expiresAt: hoursFromNow(5),
  safetyConfirmed: true, ...over,
});
const create = async (over) => (await call('POST', '/listings', { token: seller, body: draft(over) })).body.listing;
const order = (token, listingId, quantity, extra = {}) =>
  call('POST', '/orders', { token, body: { listingId, quantity, action: 'CLAIM', ...extra } });

before(async () => {
  await reseed();
  server = createApp().listen(0);
  base = `http://localhost:${server.address().port}/api`;
  [seller, ngo, student] = await Promise.all(['restaurant', 'ngo', 'individual'].map(demo));
});
after(() => { server.close(); db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('register and login; new accounts are unverified', async () => {
  const account = {
    role: 'COMMUNITY', subtype: 'SHELTER', orgName: 'New Shelter', contactName: 'A', email: 'new@x.test',
    password: 'password123', phone: '9999999999', address: '1 Road', area: 'Domlur', verified: true,
  };
  const created = await call('POST', '/auth/register', { body: account });
  assert.equal(created.status, 201);
  assert.equal(created.body.user.verified, false);
  assert.equal((await call('POST', '/auth/register', { body: account })).status, 409);
  assert.equal((await call('POST', '/auth/login', { body: { email: 'new@x.test', password: 'password123' } })).status, 200);
  assert.equal((await call('POST', '/auth/login', { body: { email: 'new@x.test', password: 'wrong-pass' } })).status, 401);
});

test('roles are enforced', async () => {
  assert.equal((await call('POST', '/listings', { token: ngo, body: draft() })).status, 403);
  assert.equal((await order(seller, 1, 1)).status, 403);
  assert.equal((await call('GET', '/listings')).status, 401);
});

test('stock cannot be oversold by concurrent claims', async () => {
  const listing = await create({ quantity: 5 });
  const results = await Promise.all(Array.from({ length: 8 }, () => order(ngo, listing.id, 1)));
  assert.equal(results.filter((r) => r.status === 201).length, 5);
  assert.equal(results.filter((r) => r.status === 409).length, 3);
  const after = (await call('GET', `/listings/${listing.id}`, { token: ngo })).body.listing;
  assert.equal(after.quantityAvailable, 0);
  assert.equal(after.status, 'RESERVED');
});

test('pickup needs the buyer code; impact and status update', async () => {
  const before = (await call('GET', '/impact/platform')).body.impact;
  const listing = await create({ quantity: 2 });
  const placed = (await order(ngo, listing.id, 2)).body.order;
  const incoming = (await call('GET', '/orders/incoming', { token: seller })).body.orders;
  assert.equal(incoming.find((o) => o.id === placed.id).pickupCode, undefined);
  const wrong = await call('POST', `/orders/${placed.id}/complete`, { token: seller, body: { pickupCode: '000000' } });
  assert.equal(wrong.status, 400);
  const ok = await call('POST', `/orders/${placed.id}/complete`, { token: seller, body: { pickupCode: placed.pickupCode } });
  assert.equal(ok.body.order.status, 'COMPLETED');
  assert.equal((await call('GET', `/listings/${listing.id}`, { token: ngo })).body.listing.status, 'COMPLETED');
  const now = (await call('GET', '/impact/platform')).body.impact;
  assert.equal(now.completedPickups, before.completedPickups + 1);
  assert.ok(Math.abs(now.redistributedKg - before.redistributedKg - 0.6) < 0.11);
});

test('impact supports monthly ranges and persistent monthly goals', async () => {
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 7)}-01`;
  const monthly = await call('GET', `/impact/me?period=month&from=${monthStart}&to=${today}`, { token: ngo });
  assert.equal(monthly.status, 200);
  assert.equal(monthly.body.impact.series.at(-1).bucketStart, monthStart);
  assert.equal(monthly.body.impact.period, 'month');
  assert.ok(monthly.body.impact.series.every((point) => typeof point.co2AvoidedKg === 'number'));
  assert.equal((await call('GET', '/impact/me?from=not-a-date', { token: ngo })).status, 400);

  const saved = await call('PUT', '/impact/goal', { token: ngo, body: { targetKg: 42.5 } });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.goal.targetKg, 42.5);
  const reread = await call('GET', '/impact/goal', { token: ngo });
  assert.equal(reread.body.goal.targetKg, 42.5);
  assert.equal((await call('PUT', '/impact/goal', { token: ngo, body: { targetKg: 0 } })).status, 400);
});

test('buy/claim must match the listing mode and the shown price', async () => {
  const paid = await create({ mode: 'SELL', price: 40 });
  assert.equal((await order(student, paid.id, 1)).status, 400);
  assert.equal((await order(student, paid.id, 1, { action: 'BUY', expectedUnitPrice: 30 })).status, 409);
  const ok = await order(student, paid.id, 2, { action: 'BUY', expectedUnitPrice: 40 });
  assert.equal(ok.body.order.amount, 80);
});

test('cancel returns stock; expiry closes listing and reservation', async () => {
  const listing = await create({ quantity: 4 });
  const first = (await order(ngo, listing.id, 4)).body.order;
  await call('POST', `/orders/${first.id}/cancel`, { token: ngo });
  const second = (await order(ngo, listing.id, 1)).body.order;
  assert.ok(second.id);
  db.prepare('UPDATE listings SET expires_at = ? WHERE id = ?').run(hoursFromNow(-1), listing.id);
  const mine = (await call('GET', '/orders/mine', { token: ngo })).body.orders;
  assert.equal(mine.find((o) => o.id === second.id).status, 'EXPIRED');
  assert.equal((await order(ngo, listing.id, 1)).status, 409);
});

test('listing validation, filtering and ownership', async () => {
  const bad = (over) => call('POST', '/listings', { token: seller, body: draft(over) });
  assert.equal((await bad({ expiresAt: hoursFromNow(-1) })).status, 400);
  assert.equal((await bad({ expiresAt: hoursFromNow(40) })).status, 400);
  assert.equal((await bad({ safetyConfirmed: false })).status, 400);
  const old = (await call('GET', '/listings?category=OLD_BATCH', { token: ngo })).body.listings;
  assert.ok(old.length && old.every((l) => l.category === 'OLD_BATCH'));
  const hostel = await demo('hostel');
  const listing = await create();
  assert.equal((await call('DELETE', `/listings/${listing.id}`, { token: hostel })).status, 403);
  assert.equal((await call('DELETE', `/listings/${listing.id}`, { token: seller })).body.result, 'deleted');
});

test('household pins are blurred; exact location only comes with an order', async () => {
  const all = (await call('GET', '/listings', { token: ngo })).body.listings;
  const home = all.find((l) => l.providerType === 'HOUSEHOLD');
  assert.equal(home.location.approximate, true);
  assert.equal(home.location.lat, Math.round(home.location.lat * 100) / 100);
  const placed = (await order(ngo, home.id, 1)).body.order;
  assert.equal(placed.pickupLat, 12.925);
});

test('messages: pickup code reaches the buyer only; canceller is not messaged', async () => {
  const { buildMessages } = await import('../src/modules/notifications/notifications.messages.js');
  const row = {
    quantity: 2, unit: 'kg', title: 'Rice', type: 'CLAIM', amount: 0, pickup_code: '482913', buyer_id: 7, seller_id: 3,
    buyer_name: 'B', seller_name: 'S', buyer_phone: '1', seller_phone: '2', seller_address: 'A',
    destination: 'A, Domlur', expires_at: hoursFromNow(2),
  };
  const placed = buildMessages('placed', row, { appUrl: 'http://x' });
  assert.ok(placed.find((m) => m.to === 'buyer').text.includes('482913'));
  assert.ok(!placed.find((m) => m.to === 'seller').text.includes('482913'));
  assert.deepEqual(buildMessages('cancelled', row, { actorId: 7, appUrl: 'http://x' }).map((m) => m.to), ['seller']);
});

test('two cancels at once return the stock only once', async () => {
  const listing = await create({ quantity: 6 });
  const mine = (await order(ngo, listing.id, 2)).body.order;
  await order(student, listing.id, 2);
  const results = await Promise.all([1, 2, 3].map(() => call('POST', `/orders/${mine.id}/cancel`, { token: ngo })));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409, 409]);
  assert.equal((await call('GET', `/listings/${listing.id}`, { token: ngo })).body.listing.quantityAvailable, 4);
});

test('editing a listing is saved before the response', async () => {
  const listing = await create();
  const res = await call('PUT', `/listings/${listing.id}`, { token: seller, body: draft({ title: 'Renamed' }) });
  assert.equal(res.body.listing.title, 'Renamed');
});

test('matching favours closer, sooner and familiar food', async () => {
  const { profile, score } = await import('../src/modules/matching/matching.score.js');
  const item = { distanceKm: 1, expiresAt: hoursFromNow(3), foodKind: 'COOKED', providerId: 1, quantityAvailable: 10, kgPerUnit: 1, isVeg: true };
  assert.ok(score(item, null).score > score({ ...item, distanceKm: 9 }, null).score);
  assert.ok(score(item, null).score > score({ ...item, expiresAt: hoursFromNow(30) }, null).score);
  const past = profile(Array(3).fill({ food_kind: 'COOKED', seller_id: 1, kg: 2, is_veg: 1 }));
  assert.ok(score(item, past).score > score({ ...item, foodKind: 'RAW', providerId: 2 }, past).score);
  assert.ok(score(item, past).score > score({ ...item, isVeg: false }, past).score);
  const ranked = (await call('GET', '/listings?sort=match', { token: ngo })).body.listings;
  assert.ok(ranked.every((l, i) => i === 0 || ranked[i - 1].match.score >= l.match.score));
});

test('expiry alerts go to nearby community accounts once per listing', async () => {
  const { sendExpiryAlerts } = await import('../src/modules/notifications/expiry-alerts.js');
  const got = [];
  const send = async (user, message) => got.push({ role: user.role, ...message });
  await sendExpiryAlerts(send);
  got.length = 0;
  await create({ title: 'Closing soon', expiresAt: hoursFromNow(2) });
  await create({ title: 'Plenty of time', expiresAt: hoursFromNow(20) });
  await Promise.all([sendExpiryAlerts(send), sendExpiryAlerts(send)]);
  assert.ok(got.length > 0 && got.every((m) => m.role === 'COMMUNITY' && m.subject === 'Expiring soon: Closing soon'));
  assert.ok(got.length <= 5);
  assert.equal(await sendExpiryAlerts(send), 0);
});
