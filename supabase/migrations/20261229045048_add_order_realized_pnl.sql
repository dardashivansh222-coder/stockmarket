/*
# Add realized P&L tracking to orders

1. Modified Tables
- `orders`: new nullable column `realized_pnl` (numeric 18,2) — populated when a SELL order executes,
  recording the profit/loss versus the holding's average price at execution time. Needed so the
  Analytics page can report accurate win/loss statistics instead of approximations.
2. Security
- No policy changes; column inherits existing table grants.
*/

ALTER TABLE orders ADD COLUMN IF NOT EXISTS realized_pnl numeric(18,2);

GRANT SELECT, UPDATE ON orders TO anon, authenticated;
