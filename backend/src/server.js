import { createApp } from './app.js';
import { env } from './config/env.js';
import { seedIfEmpty } from './db/seed-data.js';

if (env.demoMode && seedIfEmpty()) console.log('Empty database: loaded demo data');

createApp().listen(env.port, () => console.log(`FoodBridge API on http://localhost:${env.port}`));
