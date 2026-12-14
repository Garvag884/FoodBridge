import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dataDir = path.join(root, 'data');

// Optional settings file (backend/.env). Variables already set in the shell win.
const envFile = path.join(root, '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
if (process.env.VERCEL && !process.env.DATABASE_URL) {
  throw new Error('Set DATABASE_URL to a managed Postgres connection string in the Vercel project environment variables');
}

/** Use JWT_SECRET if set; otherwise generate one once and keep it in data/. */
function jwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.VERCEL) throw new Error('Set JWT_SECRET in the Vercel project environment variables');
  const file = path.join(dataDir, '.jwt-secret');
  fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(file)) fs.writeFileSync(file, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
  return fs.readFileSync(file, 'utf8');
}

export const env = {
  port: Number(process.env.PORT) || 4000,
  dbFile: process.env.DB_FILE || path.join(dataDir, 'foodbridge.db'),
  jwtSecret: jwtSecret(),
  databaseUrl: process.env.DATABASE_URL || '',
  demoMode: process.env.DEMO_MODE ? process.env.DEMO_MODE === 'true' : process.env.NODE_ENV !== 'production',
  frontendDist: path.resolve(root, '../public'),
};
