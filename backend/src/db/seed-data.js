import bcrypt from 'bcryptjs';
import { db, transaction } from './database.js';
import { insertUser } from '../modules/auth/auth.repository.js';
import { DEMO_ACCOUNTS } from '../modules/auth/auth.service.js';
import * as listings from '../modules/listings/listings.repository.js';
import * as orders from '../modules/orders/orders.service.js';

// All names, numbers and addresses below are fictional sample data.
const USERS = {
  restaurant: ['PROVIDER', 'RESTAURANT', 'Sample Spice Kitchen', 'Asha Rao', 'Indiranagar', 12.9719, 77.6412, true],
  hostel: ['PROVIDER', 'HOSTEL', 'Sample Hostel Mess', 'Vikram Shetty', 'Koramangala', 12.9352, 77.6245, true],
  household: ['PROVIDER', 'HOUSEHOLD', 'Sample Household', 'Meera Iyer', 'Jayanagar', 12.925, 77.5938, false],
  ngo: ['COMMUNITY', 'NGO', 'Sample Food Relief Trust', 'Farhan Ali', 'Domlur', 12.961, 77.6387, true],
  individual: ['COMMUNITY', 'INDIVIDUAL', 'Sample Student', 'Riya Das', 'BTM Layout', 12.9166, 77.6101, false],
};

// provider, title, category, kind, veg, mode, price, unit, kg/unit, meals/unit, qty, hours ago made, hours left, description, allergens
const LISTINGS = [
  ['restaurant', 'Veg biryani (dinner batch)', 'FRESH_SURPLUS', 'COOKED', 1, 'DONATE', 0, 'servings', 0.4, 1, 40, 1, 8, 'Cooked today, kept hot. Bring your own containers.', 'Dairy (raita)'],
  ['restaurant', 'Paneer curry and rotis', 'FRESH_SURPLUS', 'COOKED', 1, 'SELL', 60, 'servings', 0.45, 1, 20, 2, 10, 'Today’s lunch surplus at a reduced price.', 'Dairy, wheat'],
  ['restaurant', 'Day-old bread loaves', 'OLD_BATCH', 'BAKERY', 1, 'SELL', 15, 'packs', 0.4, 4, 25, 26, 30, 'Baked yesterday, sealed. Best toasted.', 'Wheat'],
  ['hostel', 'Sambar rice from mess lunch', 'FRESH_SURPLUS', 'COOKED', 1, 'DONATE', 0, 'kg', 1, 2.5, 18, 2, 9, 'Untouched surplus from the serving counter.', ''],
  ['hostel', 'Rice and toor dal (bulk)', 'OTHER', 'STAPLES', 1, 'SELL', 45, 'kg', 1, 10, 50, 72, 720, 'Unopened surplus stock from the mess store.', ''],
  ['hostel', 'Chicken curry (earlier batch)', 'OLD_BATCH', 'COOKED', 0, 'DONATE', 0, 'servings', 0.35, 1, 12, 6, 6, 'Refrigerated since lunch. Reheat fully before eating.', ''],
  ['household', 'Surplus vegetables', 'OTHER', 'RAW', 1, 'DONATE', 0, 'kg', 1, 3, 6, 20, 48, 'Tomatoes, beans and carrots.', ''],
  ['household', 'Packaged biscuits and noodles', 'OTHER', 'PACKAGED', 1, 'DONATE', 0, 'packs', 0.15, 1, 30, 240, 1440, 'Sealed and within date.', 'Wheat, soy'],
];

async function load() {
  await db.exec('DELETE FROM orders; DELETE FROM listings; DELETE FROM users;');
  const passwordHash = bcrypt.hashSync('demo1234', 10);
  const users = {};
  for (const [i, [key, [role, subtype, orgName, contactName, area, lat, lng, verified]]] of Object.entries(USERS).entries()) {
    users[key] = await insertUser({
      role, subtype, orgName, contactName, area, lat, lng, verified, passwordHash,
      email: DEMO_ACCOUNTS[key], phone: `+91 00000 0000${i}`, address: `Demo address, ${area}, Bengaluru`,
    });
  }
  const at = (hours) => new Date(Date.now() + hours * 3600_000).toISOString();
  const ids = [];
  for (const [owner, title, category, food_kind, is_veg, mode, price, unit, kg, meals, qty, ago, left, description, allergens] of LISTINGS) {
    ids.push(await listings.insert(users[owner].id, {
      title, description, category, food_kind, is_veg, allergens, mode, price, unit,
      kg_per_unit: kg, meals_per_unit: meals, quantity_total: qty, quantity_available: qty,
      prepared_at: at(-ago), expires_at: at(left),
    }));
  }
  return { users, ids };
}

export async function reseed() {
  const { users, ids } = await transaction(load);
  // Orders go through the real service so stock and statuses stay consistent.
  const done = async (listing, buyer, seller, quantity, action, price) => {
    const order = await orders.place({ listingId: ids[listing], quantity, action, expectedUnitPrice: price }, users[buyer]);
    await orders.complete(order.id, { pickupCode: order.pickupCode }, users[seller]);
  };
  await done(0, 'ngo', 'restaurant', 15, 'CLAIM');
  await done(3, 'ngo', 'hostel', 6, 'CLAIM');
  await done(2, 'individual', 'restaurant', 2, 'BUY', 15);
  await orders.place({ listingId: ids[1], quantity: 3, action: 'BUY', expectedUnitPrice: 60 }, users.individual);
}

export async function seedIfEmpty() {
  if ((await db.prepare('SELECT COUNT(*) AS n FROM users').get()).n > 0) return false;
  await reseed();
  return true;
}
