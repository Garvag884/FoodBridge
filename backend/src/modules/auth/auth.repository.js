import { db } from '../../db/database.js';

export const findById = (id) => db.prepare('SELECT * FROM users WHERE id = ?').get(id);
export const findByEmail = (email) => db.prepare('SELECT * FROM users WHERE email = ?').get(email);

export async function insertUser(u) {
  const { lastInsertRowid } = await db
    .prepare(
      `INSERT INTO users (role, subtype, org_name, contact_name, email, password_hash, phone, address, area, lat, lng, verified, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(u.role, u.subtype, u.orgName, u.contactName, u.email, u.passwordHash, u.phone, u.address,
      u.area, u.lat, u.lng, u.verified ? 1 : 0, new Date().toISOString());
  return findById(Number(lastInsertRowid));
}
