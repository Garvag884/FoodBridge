CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY,
  role          TEXT NOT NULL CHECK (role IN ('PROVIDER','COMMUNITY')),
  subtype       TEXT NOT NULL,
  org_name      TEXT NOT NULL,
  contact_name  TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  phone         TEXT NOT NULL,
  address       TEXT NOT NULL,
  area          TEXT NOT NULL,
  lat           REAL,
  lng           REAL,
  verified      INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS listings (
  id                 INTEGER PRIMARY KEY,
  provider_id        INTEGER NOT NULL REFERENCES users(id),
  title              TEXT NOT NULL,
  description        TEXT NOT NULL DEFAULT '',
  category           TEXT NOT NULL CHECK (category IN ('FRESH_SURPLUS','OLD_BATCH','OTHER')),
  food_kind          TEXT NOT NULL CHECK (food_kind IN ('COOKED','BAKERY','PACKAGED','RAW','STAPLES')),
  is_veg             INTEGER NOT NULL DEFAULT 1,
  allergens          TEXT NOT NULL DEFAULT '',
  mode               TEXT NOT NULL CHECK (mode IN ('SELL','DONATE')),
  price              INTEGER NOT NULL CHECK (price >= 0),          -- rupees per unit
  unit               TEXT NOT NULL,
  kg_per_unit        REAL NOT NULL CHECK (kg_per_unit > 0),
  meals_per_unit     REAL NOT NULL CHECK (meals_per_unit >= 0),
  quantity_total     INTEGER NOT NULL CHECK (quantity_total > 0),
  quantity_available INTEGER NOT NULL CHECK (quantity_available >= 0),
  prepared_at        TEXT NOT NULL,
  expires_at         TEXT NOT NULL,                                 -- best before
  status             TEXT NOT NULL DEFAULT 'AVAILABLE'
                     CHECK (status IN ('AVAILABLE','RESERVED','COMPLETED','EXPIRED')),
  created_at         TEXT NOT NULL,
  CHECK (quantity_available <= quantity_total)
);

CREATE TABLE IF NOT EXISTS orders (
  id           INTEGER PRIMARY KEY,
  listing_id   INTEGER NOT NULL REFERENCES listings(id),
  buyer_id     INTEGER NOT NULL REFERENCES users(id),
  seller_id    INTEGER NOT NULL REFERENCES users(id),
  type         TEXT NOT NULL CHECK (type IN ('BUY','CLAIM')),
  quantity     INTEGER NOT NULL CHECK (quantity > 0),
  unit_price   INTEGER NOT NULL,
  amount       INTEGER NOT NULL,
  kg           REAL NOT NULL,   -- snapshot, so later listing edits never rewrite history
  meals        REAL NOT NULL,
  status       TEXT NOT NULL DEFAULT 'RESERVED'
               CHECK (status IN ('RESERVED','COMPLETED','CANCELLED','EXPIRED')),
  pickup_code  TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  completed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_listings_status ON listings(status, expires_at);
CREATE INDEX IF NOT EXISTS idx_orders_buyer ON orders(buyer_id);
CREATE INDEX IF NOT EXISTS idx_orders_seller ON orders(seller_id);

CREATE TABLE IF NOT EXISTS impact_goals (
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  month        TEXT NOT NULL,
  target_kg    REAL NOT NULL CHECK (target_kg > 0),
  updated_at   TEXT NOT NULL,
  PRIMARY KEY (user_id, month)
);

-- One row per listing that has already triggered an "expiring soon" alert.
CREATE TABLE IF NOT EXISTS expiry_alerts (
  listing_id INTEGER PRIMARY KEY REFERENCES listings(id) ON DELETE CASCADE,
  sent_at    TEXT NOT NULL
);
