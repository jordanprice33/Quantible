# Quantible — Functional Community Chat

This update replaces the old, browser-only Chat demo with **shared Supabase chat rooms and messages**. Your existing Supabase Authentication and frontend environment variables are reused.

## 1. Create the chat tables and policies

1. Open your **Quantible Trading** project in Supabase.
2. Go to **SQL Editor → New query**.
3. Open `SUPABASE_CHAT_SETUP.sql` included in this ZIP. Paste its entire contents into the editor.
4. Review the SQL and select **Run**. The file creates `chat_rooms` and `chat_messages`, seeds four starting rooms, enables Row Level Security, creates authenticated-only read/insert policies, and subscribes both tables to Supabase Realtime.
5. In **Table Editor**, confirm that `chat_rooms` and `chat_messages` exist. Do not disable RLS.

**Privacy:** Rooms are public *to all signed-in Quantible users*, not private one-to-one chats. Chat messages use pseudonymous user ID prefixes, not account emails. No direct messaging or moderator controls are implemented yet. Avoid sharing sensitive information in the chat.

## 2. Run the updated website locally

Keep the existing `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` values in `.env.local` (never commit that file). From this extracted project folder:

```bash
npm install
npm run dev
```

Log in with a verified Supabase account, open **Chat**, select a room and send a message. Test **Create room** using a name like `swing-trades`; switch between rooms and verify that messages differ by room.

## 3. Test across two accounts

1. In a normal browser window, sign in as Account A.
2. In an incognito window, sign in as Account B (a different account).
3. Create a room using A. It should appear for B without a refresh if Realtime is active.
4. Send a message using A. It should appear for B in the same room. B should be able to reply.
5. Refresh both windows. Rooms/messages should remain saved.
6. Sign out and confirm Chat is no longer accessible.
7. Attempt a duplicate room name; a friendly error should appear.

If you see **Rooms unavailable**, first confirm the SQL ran in the *same Supabase project* configured by the website. If changes only appear on reload, confirm the tables are included in the `supabase_realtime` publication.

## 4. Merge and deploy

Don't replace your existing GitHub-connected project. In that project:

```bash
git switch main
git pull origin main
git switch -c feature/community-chat
```

Copy only `src/App.tsx`, `src/index.css`, `SUPABASE_CHAT_SETUP.sql`, and `SUPABASE_CHAT_SETUP.md` from this folder into the GitHub-connected project. Retain its existing `README.md` and `.env.local`.

```bash
npm install
npm run build
git add src/App.tsx src/index.css SUPABASE_CHAT_SETUP.sql SUPABASE_CHAT_SETUP.md
git commit -m "Add Supabase community chat rooms and messages"
git push -u origin feature/community-chat
```

Open a pull request into `main`, review, and merge. If deploying manually, switch local repository back to main, pull, rebuild with the already-working Supabase `.env.local`, and upload `dist` to the existing Netlify project. **The SQL setup is a separate one-time database step**; uploading `dist` alone cannot create tables.

## Limitations / next improvements

- This is shared public-room chat for signed-in users; no private rooms, roles, bans, reporting, editing or deleting messages yet.
- Up to the most recent 150 messages per room load; there is no older-history pagination.
- Room names are 3–40 characters, lowercase letters/numbers/hyphens; each message is limited to 1,000 characters.
- User labels are `Trader-xxxxxx` derived from public message author IDs, rather than configurable usernames.
- Realtime updates require the Supabase `supabase_realtime` publication. As with all public chat, add spam controls, moderation, abuse reporting and appropriate retention rules before broad public use.
- Portfolio and watchlists remain browser-local per user ID, as in the authentication release.
- **Do not add a service-role key or database password to frontend code.**
