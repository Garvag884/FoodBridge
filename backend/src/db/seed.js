import { reseed } from './seed-data.js';

await reseed();
console.log('Database reset with demo data. Demo password for every account: demo1234');
