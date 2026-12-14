import { createApp } from './app.js';
import { env } from './config/env.js';
import { seedIfEmpty } from './db/seed-data.js';
import { sendExpiryAlerts } from './modules/notifications/expiry-alerts.js';
import { expireStale } from './modules/listings/listings.status.js';

if (env.demoMode && await seedIfEmpty()) console.log('Empty database: loaded demo data');

await expireStale();
const expirySweep = setInterval(() => expireStale().then(() => sendExpiryAlerts()).catch((error) => console.error('Expiry sweep failed:', error)), 60_000);
expirySweep.unref();
createApp().listen(env.port, () => console.log(`FoodBridge API on http://localhost:${env.port}`));
