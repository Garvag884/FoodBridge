import { createApp } from './app.js';
import { env } from './config/env.js';
import { seedIfEmpty } from './db/seed-data.js';
import { expireStale } from './modules/listings/listings.status.js';

if (env.demoMode && seedIfEmpty()) console.log('Empty database: loaded demo data');

expireStale();
const expirySweep = setInterval(expireStale, 60_000);
expirySweep.unref();
createApp().listen(env.port, () => console.log(`FoodBridge API on http://localhost:${env.port}`));
