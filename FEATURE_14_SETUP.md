# Feature 14 — Optional Alpaca IEX latest-trade pricing

## What this feature does
- Adds a **Price source** selector: default fixed demo prices; optional Alpaca IEX latest-trade prices.
- Refreshes every 60 seconds when IEX is selected. Calls Netlify server function `/api/market-quotes`.
- Updates supported price views, holdings, P&L, and virtual fill price for fresh symbols.
- Blocks **IEX-mode trades** when a quote is missing or over 5 minutes old.
- Keeps simulation-only transactions and existing Supabase account data.
- Missing/stale IEX quotes are **clearly labeled demo fallbacks for display**, not trade prices.

## Important limitations
- IEX is **one exchange**, not a consolidated US market quote; latest trade is **not** an executable bid/ask.
- The market is closed on weekends/holidays; latest trades become stale and IEX-mode trading stays blocked. Switch to demo to trade.
- The price chart, top movers, static change/volume samples and stored historical portfolio chart are still illustrative/historical observations, not live feeds.
- This feature does not provide websocket tick-by-tick data. Prices are polled every 60 seconds.
- Never publish raw provider credentials or redistribute market data without checking your Alpaca plan/rights.

## Local testing
1. `npm install` then `npm run build`.
2. For local **demo mode**: `npm run dev` (no provider account needed).
3. For local **IEX mode**, install Netlify CLI (`npm install -g netlify-cli`), have an Alpaca market data account, add environment variables in Netlify, then run `netlify dev` so the function is served locally.
4. Verify live quotes during US trading hours, and stale IEX trading block on closed markets.

## Netlify deployment: manual dist upload alone CANNOT deploy functions
1. Use Git-connected Netlify deployment, or Netlify CLI.
2. Netlify environment variables (Functions scope): `APCA_API_KEY_ID`, `APCA_API_SECRET_KEY` (Alpaca account credentials). **No `VITE_` prefix**. Keep existing `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` configured at build time.
3. Git-connected: Netlify Site → Build & deploy → Link repository, select Quantible, configure build `npm run build`, publish `dist`, and deploy the repository that contains `netlify/functions/market-quotes.mjs`.
4. CLI alternative: from root `npx netlify-cli deploy --prod --build` after linking the site and configuring variables, including Supabase build variables. Verify `/api/market-quotes` returns JSON and never exposes secrets.
5. If you keep manual `dist` drag-and-drop, **only demo mode will work**. The IEX option will show "market data unavailable."

## Test checklist
- [ ] Demo mode unaffected and can trade.
- [ ] IEX mode returns recent trade timestamps and updates quotes / portfolio value.
- [ ] IEX stale/missing symbol prevents virtual order.
- [ ] Account, auth, chat, unread, replies, reactions, profiles survive refresh.
- [ ] API secret never appears in Vite bundle/ GitHub.
