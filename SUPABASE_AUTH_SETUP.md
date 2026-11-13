# Quantible — Supabase Authentication Setup

This release implements **real email/password sign-up, sign-in, password recovery, persistent sessions, and sign-out** using Supabase Auth. Supabase securely stores password hashes; Quantible does **not** store plaintext passwords.

## 1. Create and configure Supabase

1. Create a Supabase project at https://supabase.com/dashboard.
2. Open **Project Settings → API** (or the project's Connect dialog) and copy the **Project URL** and **publishable key** (or legacy `anon` key). **Never** use `service_role` or secret API keys in a browser app.
3. Under **Authentication → Providers → Email**, ensure email/password login is enabled. Keep **Confirm email** enabled for production.
4. Under **Authentication → URL Configuration**, configure your live Netlify URL as the **Site URL**. Add exact redirect URLs for `http://localhost:5173/**`, your actual local Vite port (if different), and `https://YOUR-SITE.netlify.app/**`. For example, if Vite runs on 8443, add `http://localhost:8443/**`.
5. For password recovery and sign-up confirmation emails, configure an SMTP provider if needed for reliable delivery beyond Supabase's built-in email limits.

## 2. Configure your local project

Create `.env` alongside `package.json` containing (use the real project values):

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
```

Do not share credentials or commit `.env` (it is gitignored). These particular URL/anon values are intended for browser use, **not privileged secrets**. Never put passwords or `service_role` credentials here.

Run:

```bash
npm install
npm run dev
```

Register a test user on the Login page, verify the email if required, log in, refresh, and log out. Test a second user in another browser profile.

## 3. Netlify

Configure the SAME `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as Netlify environment variables with **Builds** scope; Vite embeds them into the client bundle at **build time**. Commit the code on a feature branch and connect your Netlify site to GitHub (or use another build-based deployment method). Rebuild/redeploy the site after adding the variables.

These two `VITE_*` variables are public client configuration, **not secrets**. Do not reuse your Alpaca secrets or Netlify server-only `ALPACA_*` variables here.

## Scope and limitations

- Supabase Auth stores account credentials securely. Quantible never sends a real-money order.
- **Trading and watchlists still use browser-local storage, now scoped by Supabase user ID.** This avoids mixing accounts in the same browser but does NOT sync portfolio/watchlists across devices and is not a protected server database. Existing anonymous demo data is not automatically imported; it remains under the prior local-storage key. Migrating portfolio/watchlists to Supabase requires a database schema and row-level security (RLS) policies in a subsequent feature.
- Chat remains a local UI demo for now; real shared chat with authenticated users is a separate feature.
- Configure proper email verification, password policy, rate limits, bot protection, and redirect allowlists before inviting broad public registration.
- Do not store or display user passwords in plaintext anywhere.

## Test checklist

- Wrong password is rejected.
- New account registration works, and email verification is respected.
- Logout prevents access until signing in again.
- Session persists across refresh.
- Password recovery email and password update work.
- Two users on the same browser profile do not share local simulated balances/watchlists.
- All existing trading, search, CSV export, and watchlist UI still works.
