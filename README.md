# FoodBridge: Food Waste Reduction and Redistribution Platform

Restaurants, hostels and households list surplus food. Community kitchens, NGOs, shelters, groups and individuals claim it free or buy it at a discount. The platform counts what gets recovered and handed over.

## 1. System and folder structure

React 18 + Tailwind 4 (Vite) → REST/JSON with JWT → Express → SQLite (built into Node).

```
foodbridge/
├── backend/
│   ├── src/
│   │   ├── server.js, app.js
│   │   ├── config/        env, shared constants
│   │   ├── db/            schema.sql, database.js (transactions), seed-data.js, seed.js
│   │   ├── middleware/    auth + role guard, error handler
│   │   ├── modules/
│   │   │   ├── auth/      routes → controller → service → repository
│   │   │   ├── listings/  routes → controller → service → repository, status rules
│   │   │   ├── orders/    routes → controller → service → repository
│   │   │   └── impact/    routes → service
│   │   └── utils/         errors, validation, distance
│   ├── tests/api.test.js
│   └── data/              database (created at run time)
└── frontend/src/
    ├── api/               fetch client
    ├── context/           session
    ├── components/        layout, cards, form, checkout, orders, impact tracker
    └── pages/             login/register, provider and community dashboards
```

## 2. Backend

### Rules
- **Roles** (`PROVIDER`, `COMMUNITY`) are read from the database on every request.
- **No overselling:** orders run in a `BEGIN IMMEDIATE` transaction with a conditional stock decrement.
- **Listing status:** `AVAILABLE` (stock left), `RESERVED` (all taken, pickup pending), `COMPLETED` (all collected), `EXPIRED` (past best-before or withdrawn).
- **Order status:** `RESERVED` → `COMPLETED`, `CANCELLED` (stock returns) or `EXPIRED`.
- **Pickup proof:** the buyer gets a 6-digit code; the provider enters it to complete the order.
- **Food safety:** safety declaration required; cooked food can be listed for at most 24 h after preparation.
- **Privacy:** street address and phone are shared only once an order exists.
- **Expiry** is applied on each API request, so no background job is needed.

### API
All paths start with `/api`. Send `Authorization: Bearer <token>` where auth is required. Errors are `{ "error": "message" }`.

| Method and path | Who | Body / query |
|---|---|---|
| POST `/auth/register` | public | `role, subtype, orgName, contactName, email, password, phone, address, area, lat?, lng?` |
| POST `/auth/login` | public | `email, password` |
| POST `/auth/demo` | public (demo mode) | `account`: restaurant, hostel, household, ngo, individual |
| GET `/auth/me` | signed in | |
| GET `/listings` | signed in | `category, foodKind, mode, maxPrice, veg=true, q, sort=distance\|price` (default: expiring soonest) |
| GET `/listings/mine` | provider | |
| GET `/listings/:id` | signed in | |
| POST `/listings` | provider | listing fields (below) |
| PUT `/listings/:id` | owner | all listing fields |
| DELETE `/listings/:id` | owner | deletes, or withdraws if it has order history; refused while pickups are pending |
| POST `/orders` | community | `listingId, quantity, action: BUY\|CLAIM, expectedUnitPrice` (required for BUY) |
| GET `/orders/mine` | community | |
| GET `/orders/incoming` | provider | |
| POST `/orders/:id/complete` | seller | `pickupCode` |
| POST `/orders/:id/cancel` | buyer or seller | |
| GET `/impact/platform` | public | |
| GET `/impact/me` | signed in | |

Listing fields: `title, description, category (FRESH_SURPLUS|OLD_BATCH|OTHER), foodKind (COOKED|BAKERY|PACKAGED|RAW|STAPLES), isVeg, allergens, mode (SELL|DONATE), price (whole rupees), unit (servings|kg|packs|pieces), quantity, kgPerUnit, mealsPerUnit, preparedAt, expiresAt, safetyConfirmed`

### Impact definitions
- **Listed:** all food ever posted.
- **Recovered:** claimed or bought (pending or collected).
- **Redistributed:** actually collected.
- **Active matches:** orders awaiting pickup.

Weights and meals come from the provider's per-unit estimates.

## 3. Frontend
- **Login / register** with role and subtype choice, plus one-click demo logins.
- **Provider:** impact tracker, post/edit/remove listings, Active / Claimed / Completed / Expired tabs, confirm pickups.
- **Community:** three separate category sections, search and filters, nearest-first sorting, Buy or Claim with quantity and confirmation, pickup tracking.

## 4. Setup and run

Needs **Node.js 22.13 or newer** (`node -v`). Run from the `foodbridge` folder.

```bash
npm run setup     # install both sides and load demo data
npm run dev       # API on :4000, web app on http://localhost:5173
```

Single-server production build:

```bash
npm run build
npm start         # http://localhost:4000
```

## 5. Deploy to Vercel

The Vercel config deploys the Vite frontend as static files and routes `/api/*` to Express functions. Vercel's filesystem is temporary, so production uses a managed Postgres database (Neon); local development continues to use SQLite when `DATABASE_URL` is unset. The Postgres schema is created automatically when the API first starts.

1. Create a Neon Postgres database and use its **pooled** connection URL.
2. Import this GitHub repository into Vercel with the repository root as the project root. Vercel reads `vercel.json` for the build and routing setup.
3. Add these environment variables in the Vercel project settings for Production and Preview:

   - `DATABASE_URL`: the pooled Neon connection URL
   - `JWT_SECRET`: a long random secret (generate with `openssl rand -hex 32`)
   - `DEMO_MODE`: `false`
   - `NOTIFICATIONS`: `off` (until email/WhatsApp credentials are configured)

4. Deploy, then register a provider and a community account. Production does not seed demo users.

Do not point Vercel at a local SQLite file: serverless function storage is read-only except for temporary `/tmp` scratch space, and function instances do not share that scratch data. See [Vercel function filesystem limits](https://vercel.com/docs/functions/runtimes#file-system-support) and [Neon on Vercel](https://vercel.com/marketplace/neon).

Other commands: `npm test` (API tests), `npm run seed` (**erases all data** and reloads the demo).

Demo listings expire a few hours after seeding. Run `npm run seed` before a presentation.

Demo password: `demo1234` (emails: `restaurant@`, `hostel@`, `household@`, `ngo@`, `individual@demo.test`).

Optional environment variables: `PORT` (the dev proxy expects 4000), `DB_FILE`, `JWT_SECRET`, `DEMO_MODE=false`.

Node may print "SQLite is an experimental feature". The warning is harmless.

## 6. Map and notifications

**Map:** choose **Map** on the Browse screen. Green pins are providers; tap one to claim or buy. Household pins are blurred to about 1 km until you order. **Directions** (after ordering) opens Google Maps. Map tiles come from OpenStreetMap and need internet.

**Notifications** go out on a new claim or order, a completed pickup and a cancellation. They are off until configured:

```bash
cp backend/.env.example backend/.env    # then fill it in, and restart npm run dev
```

- **Email:** any SMTP account. For Gmail use an App password, not your normal password.
- **WhatsApp:** Twilio Sandbox, for testing only. Each recipient first sends `join <your code>` to the sandbox number. Free-form messages reach them for 24 h after their last message to it.
- Demo accounts have fake addresses and numbers, so set `NOTIFY_OVERRIDE_EMAIL` / `NOTIFY_OVERRIDE_PHONE` to receive their messages yourself.
- Failures are logged in the terminal and never block an order.

## 7. Limits of this MVP
Before real use it needs:
- Demo mode off (`DEMO_MODE=false` or `NODE_ENV=production`), with a fresh database so the demo accounts don't exist.
- An admin flow to verify organisations. New accounts stay "Unverified" but can still list and claim.
- Real payments (currently "pay at pickup").
- Rate limiting and per-account claim caps.
- HTTPS, and ideally httpOnly cookies instead of `localStorage` tokens.
- A food-safety and legal review for your region.

## Smart matching and expiry alerts

- **Recommended for you** and the **Best match** sort score each listing out of 100: distance 35, time left 30, similarity to past orders 25, enough for the usual order size 10. Non-veg food scores half for accounts that have only ever ordered veg (3+ orders). These are fixed rules, not a trained model (`modules/matching/matching.score.js`).
- **Expiry alerts** email or WhatsApp the best-matched community accounts within 10 km when unclaimed food has 3 hours left. Each listing is alerted once. Needs notifications configured. On Vercel there is no timer, so alerts are sent when someone next uses the site.

To run the tests against Postgres: `TEST_DATABASE_URL=postgresql://... npm test` (**erases that database**, so use a throwaway one).
