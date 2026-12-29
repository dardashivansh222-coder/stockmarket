/*
# Create core trading simulator tables

1. New Tables
- `account` - single-row virtual wallet settings (starting capital, current cash balance).
- `transactions` - immutable wallet ledger recording every cash movement.
- `holdings` - current stock positions with average price and quantity.
- `orders` - all order types with full lifecycle tracking.
- `watchlists` / `watchlist_items` - custom watchlists.
- `journal_entries` - trading journal notes.
- `instruments` - updatable instrument database.
2. Security
- RLS enabled on all tables, full CRUD granted to anon + authenticated (single-tenant personal app, no sign-in).
*/

CREATE TABLE IF NOT EXISTS account (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  starting_capital numeric(18,2) NOT NULL DEFAULT 100000.00,
  cash_balance numeric(18,2) NOT NULL DEFAULT 100000.00,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('DEPOSIT','WITHDRAWAL','BUY','SELL','CHARGES','REALIZED_PNL','CASH_ADJUSTMENT')),
  amount numeric(18,2) NOT NULL,
  symbol text,
  quantity numeric(18,4),
  price numeric(18,4),
  description text NOT NULL DEFAULT '',
  order_id uuid,
  balance_after numeric(18,2),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS holdings (
  symbol text PRIMARY KEY,
  exchange text NOT NULL DEFAULT 'NSE',
  quantity numeric(18,4) NOT NULL DEFAULT 0,
  avg_price numeric(18,4) NOT NULL DEFAULT 0,
  realized_pnl numeric(18,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  symbol text NOT NULL,
  exchange text NOT NULL DEFAULT 'NSE',
  side text NOT NULL CHECK (side IN ('BUY','SELL')),
  order_type text NOT NULL CHECK (order_type IN ('MARKET','LIMIT','SL','SL-M')),
  quantity numeric(18,4) NOT NULL,
  limit_price numeric(18,4),
  stop_price numeric(18,4),
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','EXECUTED','CANCELLED','REJECTED')),
  filled_quantity numeric(18,4) NOT NULL DEFAULT 0,
  filled_price numeric(18,4),
  charges numeric(18,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS watchlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS watchlist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  watchlist_id uuid NOT NULL REFERENCES watchlists(id) ON DELETE CASCADE,
  symbol text NOT NULL,
  exchange text NOT NULL DEFAULT 'NSE',
  added_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (watchlist_id, symbol)
);

CREATE TABLE IF NOT EXISTS journal_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  symbol text,
  trade_date date DEFAULT CURRENT_DATE,
  strategy text,
  reason text,
  mistakes text,
  observations text,
  outcome text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS instruments (
  symbol text PRIMARY KEY,
  name text NOT NULL,
  exchange text NOT NULL DEFAULT 'NSE',
  sector text,
  is_index boolean NOT NULL DEFAULT false,
  is_etf boolean NOT NULL DEFAULT false,
  market_cap_category text,
  yahoo_suffix text NOT NULL DEFAULT '.NS',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE account ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE holdings ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE watchlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE watchlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE instruments ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON account, transactions, holdings, orders, watchlists, watchlist_items, journal_entries, instruments TO anon, authenticated;

DROP POLICY IF EXISTS "anon_select_account" ON account;
CREATE POLICY "anon_select_account" ON account FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_update_account" ON account;
CREATE POLICY "anon_update_account" ON account FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_insert_account" ON account;
CREATE POLICY "anon_insert_account" ON account FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_select_transactions" ON transactions;
CREATE POLICY "anon_select_transactions" ON transactions FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_transactions" ON transactions;
CREATE POLICY "anon_insert_transactions" ON transactions FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_select_holdings" ON holdings;
CREATE POLICY "anon_select_holdings" ON holdings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_holdings" ON holdings;
CREATE POLICY "anon_insert_holdings" ON holdings FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_holdings" ON holdings;
CREATE POLICY "anon_update_holdings" ON holdings FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_holdings" ON holdings;
CREATE POLICY "anon_delete_holdings" ON holdings FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_orders" ON orders;
CREATE POLICY "anon_select_orders" ON orders FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_orders" ON orders;
CREATE POLICY "anon_insert_orders" ON orders FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_orders" ON orders;
CREATE POLICY "anon_update_orders" ON orders FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_orders" ON orders;
CREATE POLICY "anon_delete_orders" ON orders FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_watchlists" ON watchlists;
CREATE POLICY "anon_select_watchlists" ON watchlists FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_watchlists" ON watchlists;
CREATE POLICY "anon_insert_watchlists" ON watchlists FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_watchlists" ON watchlists;
CREATE POLICY "anon_delete_watchlists" ON watchlists FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_watchlist_items" ON watchlist_items;
CREATE POLICY "anon_select_watchlist_items" ON watchlist_items FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_watchlist_items" ON watchlist_items;
CREATE POLICY "anon_insert_watchlist_items" ON watchlist_items FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_watchlist_items" ON watchlist_items;
CREATE POLICY "anon_delete_watchlist_items" ON watchlist_items FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_journal" ON journal_entries;
CREATE POLICY "anon_select_journal" ON journal_entries FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_journal" ON journal_entries;
CREATE POLICY "anon_insert_journal" ON journal_entries FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_journal" ON journal_entries;
CREATE POLICY "anon_update_journal" ON journal_entries FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_journal" ON journal_entries;
CREATE POLICY "anon_delete_journal" ON journal_entries FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_instruments" ON instruments;
CREATE POLICY "anon_select_instruments" ON instruments FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_instruments" ON instruments;
CREATE POLICY "anon_insert_instruments" ON instruments FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_instruments" ON instruments;
CREATE POLICY "anon_update_instruments" ON instruments FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_instruments" ON instruments;
CREATE POLICY "anon_delete_instruments" ON instruments FOR DELETE TO anon, authenticated USING (true);
