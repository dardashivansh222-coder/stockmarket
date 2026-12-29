# Project memory

## Product intent & audience

- Virtual trading simulator for Indian markets (NSE/BSE equities and F&O), production-quality, fully featured.
- Core flows: search stocks, place virtual orders (market/limit/stop-loss/stop-limit), manage holdings, track P&L, analyze performance.
- Audience: Indian retail traders practicing with a virtual wallet (default starting capital ₹1,00,000) — expects realistic Indian cost model and INR formatting.

## Brand personality & voice

- Honest and transparent about data provenance: feed labeled delayed/near-live (never "real-time"), market depth labeled "SIMULATED", option premiums labeled "model-calculated" (Black-Scholes).
- Show unavailable data as an explicit state with a badge instead of fabricating numbers.

## Visual design & UX direction

- Vite + React SPA, JSX, Tailwind CSS, lucide-react icons, `@/` path alias for `src/` modules.
- Main screens: Dashboard/Search, F&O Lab, Portfolio, Orders, Journal, Learning Centre, News, Analytics, Settings.
- Portfolio rows: quantity, avg price, LTP, invested vs current value, total/day P&L, allocation bars.
- Quick-pick capital amounts (₹50k/₹1L/₹5L/₹10L) plus free-form entry with confirmation screens before destructive/irreversible settings changes.
- Header shows a persistent market-data quality badge.
- Destructive actions (e.g., fresh-session wipe) require explicit confirmation.

## Decisions, constraints & rationale

- Market data via a server-side Yahoo Finance proxy, ~30s refresh; free feed has limited intraday history depth — known limitation.
- Market depth simulated (real depth requires licensed exchange feed); option premiums computed via Black-Scholes on real underlying prices.
- Zero-brokerage discount-broker cost model: deduct STT, exchange fees, GST, SEBI fees, stamp duty per trade.
- Wallet balance persisted server-side (database) so it survives reloads; every rupee movement recorded in an append-only ledger.
- Wallet guards: reject unaffordable buys and sells of unowned shares; open limit/stop orders trigger on real price crossing, and are modifiable/cancellable from the Orders tab.
- Settings → Edit Starting Capital offers two modes: "keep my account" (only reference figure changes, history untouched) or "fresh session" (wipes history after confirmation).
- Corporate-actions data (dividends/splits calendars) unavailable from free sources — surfaced as a note on the News page.
- Canonical market-data service lives in `src/lib/market-data.ts`; a duplicate file was removed.
- Build, type-check, and lint kept passing after changes.

## Open questions & assumptions

- Assumes ₹1,00,000 default starting capital is the right default for new users.
- Intraday candle history depth is limited by Yahoo's free feed; longer lookback may need a paid source.
- Persistence layer (database) exists server-side; exact provider/shape not yet pinned down in memory.
- No live option-chain depth; may need a licensed feed if real depth is ever required.