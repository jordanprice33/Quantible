# Feature 12 — Replies, Reactions and @Mentions

## Setup
1. Keep the existing working Supabase project (same URL and publishable key).
2. In Supabase **SQL Editor**, run `FEATURE_12_SUPABASE.sql` once. No prior chat content is deleted.
3. Copy your working private `.env.local` into this extracted project root. Never commit it.
4. In VS Code terminal: `npm install`, `npm run build`, then `npm run dev`.
5. Sign in with two different Quantible accounts, using normal and Incognito browsers.

## Tests
- In a chat room, send a message with Account A. Account B clicks **↩ Reply**, writes a reply and sends it. The quoted parent message should appear above the reply.
- Click **👍** on a message. The count should show 1 in both accounts; click again to remove it.
- Have Account A send a message. Account B clicks **@ Mention** under it, then sends a new message. The `@Trader-xxxxxxxx` label appears, and Account A's unread count rises when that room isn't open.
- Switch rooms; replies and reactions should remain associated with the original room.
- Refresh and sign in on another device; reactions and replies should persist.
- A user can remove only their own reactions. A reply cannot point to a message in a different room (database trigger).
- Older existing chat messages, rooms, trading analytics and notifications still work.

## Notes
- Mentions are available for users who have **already posted in the open room**. No public user directory or email addresses are displayed.
- @Mentions use the existing room's unread count and are highlighted in message text; dedicated mention-only badges, user profiles and push notifications are not included yet.
- New reply links only display the preview when the referenced message is among the most recent 150 loaded messages. Older parents show a safe fallback.
- Existing Supabase Row Level Security policies and `authenticated` grants must remain enabled. Do **not** put service-role keys in the browser.

## GitHub (after local tests)
From the original GitHub-connected clone, create `feature/chat-replies-reactions-mentions` off `main`. Transfer `src/App.tsx`, `src/index.css`, `FEATURE_12_SUPABASE.sql`, and `FEATURE_12_SETUP.md`. Build, review `git status`, commit and open a pull request. Then build `main` with your own `.env.local` and manually deploy `dist` to Netlify.
