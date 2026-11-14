# Quantible Feature 8 — Supabase portfolio and watchlist storage

This feature persists **per-user virtual trading accounts** (settled and unsettled cash, positions, and transaction history) and **per-user watchlists** (lists, selected list, symbols, and demo-price alerts) in Supabase.

## 1. Configure Supabase (before starting the app)

1. Open your existing Supabase **Quantible Trading** project.
2. Go to **SQL Editor → New query**.
3. Open `SUPABASE_PORTFOLIO_WATCHLIST_SETUP.sql` in this folder, copy it, and run it **once**. It creates `public.quantible_account_state` and `public.quantible_watchlist_state`.
4. In **Table Editor**, check that both tables exist. Their row-level security (RLS) policies permit authenticated users to read/write **only their own row**.
5. Leave existing Authentication and Community Chat tables untouched.

## 2. Run the new project locally

1. Open the extracted project directory in VS Code.
2. Copy `.env.local` from your *working, private* local Quantible project to this extracted project. It must contain `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (publishable key, not a secret/service-role key).
3. Run `npm install`, `npm run build`, then `npm run dev`.
4. Open the local address and sign in to your existing Supabase user account.

**Important:** Do not commit `.env.local`, passwords, or Supabase secret keys to GitHub. The publishable key is allowed in the client; the RLS policies provide per-user access control.

## 3. One-time browser-data migration

- On first sign-in **when there is no cloud record for the user**, the app imports that user's current local browser account and watchlists into Supabase.
- On later sign-ins, if a cloud record exists, it **takes priority** over any old browser data. Local storage remains a per-device backup of the latest successfully saved cloud data.
- If you have important demo trades on your current computer, **sign in there first** so they can be imported. A new device with a blank account must not be used to initialize your cloud account first.
- If network access or Supabase permissions fail, the app shows an error and **does not silently replace cloud data with local defaults**.
- Multiple concurrent edits to the same dataset aren't merged automatically: a version conflict is rejected, and the app asks you to reload rather than overwriting the newer version. For testing, edit from only one device at a time.

## 4. Test checklist

1. Account A: sign in and ensure Portfolio loads; buy one share of AAPL; check that the green cloud status shows saved.
2. Supabase **Table Editor → quantible_account_state**: confirm Account A has one row with a JSON `payload`, and its `version` increments after saving.
3. Account A: create and rename a watchlist, add/remove symbols, create a simulated price alert; verify the cloud status, then inspect `quantible_watchlist_state`.
4. Refresh the page; the data must remain unchanged.
5. Sign into **Account A on a second browser or device**; verify the same holdings, ledger, watchlists, and alerts appear.
6. Sign in as **Account B**; verify Account A's trading data and watchlists are not visible. Each account has its own row.
7. Perform a sale with Account A and check that unsettled funds and transaction history persist.
8. Ensure Community Chat continues to work and the old hard-coded Chat notification '3' is absent.
9. Try two devices editing the same watchlist simultaneously: the stale save should be rejected and a cloud save error displayed rather than silently losing the newer data.

## 5. GitHub and deployment

After the tests pass, create `feature/cloud-storage` from your existing GitHub `main` and transfer:

- `src/App.tsx` (replace)
- `src/index.css` (replace)
- `src/cloudStorage.ts` (new)
- `src/useCloudSnapshot.ts` (new)
- `SUPABASE_PORTFOLIO_WATCHLIST_SETUP.sql` (new)
- `FEATURE_8_SETUP.md` (optional documentation)

**Keep** your existing `README.md`, `src/supabase.ts`, `src/trading.ts`, `src/watchlists.ts`, `.env.local` (local only), chat SQL, and package configuration. Run `npm run build` in the GitHub-connected project, push the branch and open a pull request. After merging, rebuild `main` locally using your Supabase `.env.local` and manually upload the new `dist` to your existing Netlify website.

## Boundaries

- Virtual money and fixed demo stock prices only. This does not provide live quotes, broker execution, or secure server-enforced trade accounting.
- Browser clients can still alter their own virtual balances; this is appropriate for a classroom simulation, **not** a real-money service.
- This stores JSON snapshots rather than normalized ledger tables. Optimistic versioning avoids silent lost updates but doesn't automatically merge concurrent changes. Advanced multi-user server transactions would require a further backend step.
