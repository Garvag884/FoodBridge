import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { ROLES, SUBTYPES } from '../../config/constants.js';
import { conflict, forbidden, notFound, unauthorized, badRequest } from '../../utils/errors.js';
import { number, oneOf, text } from '../../utils/validate.js';
import { findByEmail, insertUser } from './auth.repository.js';

export const DEMO_ACCOUNTS = {
  restaurant: 'restaurant@demo.test',
  hostel: 'hostel@demo.test',
  household: 'household@demo.test',
  ngo: 'ngo@demo.test',
  individual: 'individual@demo.test',
};

export const publicUser = (u) => ({
  id: u.id, role: u.role, subtype: u.subtype, orgName: u.org_name, contactName: u.contact_name,
  email: u.email, phone: u.phone, address: u.address, area: u.area, lat: u.lat, lng: u.lng,
  verified: Boolean(u.verified),
});

const session = (user) => ({
  token: jwt.sign({ sub: String(user.id) }, env.jwtSecret, { expiresIn: '7d', algorithm: 'HS256' }),
  user: publicUser(user),
});

export async function register(body) {
  const role = oneOf(body.role, Object.values(ROLES), 'role');
  const email = text(body.email, 'Email').toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw badRequest('Enter a valid email address');
  const password = typeof body.password === 'string' ? body.password : '';
  if (password.length < 8 || password.length > 72) throw badRequest('Password must be 8 to 72 characters');
  const phone = text(body.phone, 'Phone', { max: 20 });
  if (!/^\+?[\d\s-]{8,}$/.test(phone)) throw badRequest('Enter a valid phone number');
  const coord = (v, field, limit) =>
    v === null || v === undefined || v === '' ? null : number(v, field, { min: -limit, max: limit });
  const user = {
    role,
    subtype: oneOf(body.subtype, SUBTYPES[role], 'Account type'),
    orgName: text(body.orgName, 'Organisation / kitchen name', { max: 80 }),
    contactName: text(body.contactName, 'Contact person', { max: 80 }),
    email, phone,
    address: text(body.address, 'Address'),
    area: text(body.area, 'Area', { max: 60 }),
    lat: coord(body.lat, 'Latitude', 90),
    lng: coord(body.lng, 'Longitude', 180),
    verified: false, // verification is granted by the platform, never self-declared
  };
  if (await findByEmail(email)) throw conflict('An account with this email already exists');
  return session(await insertUser({ ...user, passwordHash: bcrypt.hashSync(password, 10) }));
}

export async function login(body) {
  const user = await findByEmail(text(body.email, 'Email').toLowerCase());
  if (!user || !bcrypt.compareSync(String(body.password ?? ''), user.password_hash)) {
    throw unauthorized('Incorrect email or password');
  }
  return session(user);
}

export async function demoLogin(body) {
  if (!env.demoMode) throw forbidden('Demo login is disabled');
  const email = DEMO_ACCOUNTS[oneOf(body.account, Object.keys(DEMO_ACCOUNTS), 'account')];
  const user = await findByEmail(email);
  if (!user) throw notFound('Demo data is missing. Run: npm run seed');
  return session(user);
}
