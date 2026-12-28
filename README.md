# Quantible — Stock Trading Simulator

## Project Overview

Quantible is a web-based stock trading simulator developed for a Software Engineering course at Marshall University. Users can practice stock trading with **virtual money**, manage portfolios and watchlists, and communicate in community chat rooms.

**Educational simulation only:** Quantible does not execute real-money trades. Stock prices and price alerts currently use simulated data; real-time market prices are on hold.

## Live Website

**[Launch Quantible](https://quantibletrading.netlify.app)**

## Team Members

Sean, Aaron, Joey, James, Jordan, and De'Jon

## Technologies Used

- React, TypeScript, Vite, and Tailwind CSS
- Figma — initial interface design
- GitHub — source control and team collaboration
- Netlify — live website hosting
- Supabase — authentication, chat, and cloud data storage

## Project Structure

- `src/` — Application source code.
- `public/` — Static application assets.
- `netlify/functions/` — Serverless backend functions.
- `.env.example` — Environment configuration template.
- `package.json` — Project dependencies and scripts.
- `vite.config.ts` — Vite build configuration.
## Current Features

- **Virtual trading:** Buy and sell supported stocks using virtual funds, with checks for insufficient cash and insufficient shares.
- **Portfolio and ledger:** View holdings, cash balances, and transaction history; filter transactions and export CSV files.
- **Stock search:** Find supported stocks by ticker or company name and open their detail pages.
- **Watchlists:** Create, rename, and delete watchlists; add and remove symbols; set, edit, and remove simulated price alerts.
- **User authentication:** Register, confirm an email, sign in, sign out, and request a password reset through Supabase Auth.
- **Community chat:** Create rooms, switch rooms, send messages, and view stored conversations with real-time updates between signed-in users.
- **Supabase cloud storage:** Save each user's simulated portfolio, transactions, watchlists, and alerts so they can be accessed across browsers and devices.

## Current Limitations

- Market prices and price alerts are simulated; **live-price integration is on hold**.
- Price alerts are evaluated against demo prices while the watchlist is being viewed, not monitored continuously in the background.
- Unread chat notification counts have not been implemented.
- Account synchronization depends on a successful connection to Supabase.

## Planned Improvements

- Accurate unread chat notifications and @mentions
- Portfolio performance charts and trading statistics
- Additional testing of trading settlement behavior, data synchronization, and security
- Real-time market prices when the data-provider integration is ready
- Additional account-management functionality

## Project Status

Eight major functional upgrades have been developed and published to the live website. The team is continuing to test and improve the application.
