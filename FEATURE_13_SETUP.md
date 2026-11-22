# Quantible Feature 13 — User Profiles & Display Names

This project builds directly on Feature 12. It preserves trading statistics, portfolio performance, chat replies, reactions, @Trader-ID mentions, and room unread counts.

## 1. Supabase database setup
1. Sign in to the **same Supabase project** as your existing Quantible deployment.
2. Open **SQL Editor → New query**.
3. Paste and run the entire `FEATURE_13_SUPABASE.sql` file.
4. Verify the `quantible_profiles` table exists (Table Editor).

The SQL creates an authenticated-user-only public trader profile table. Display name and bio are readable by other signed-in members. Only the owner can create/update a profile. No emails are exposed. Old chat messages are unchanged and continue linking to the same author UUID.

## 2. Local testing
1. Extract this ZIP; open its project folder in VS Code.
2. Copy your existing working `.env.local` into the same directory as `package.json`. Never commit `.env.local`.
3. Run `npm install`, `npm run build`, then `npm run dev`.
4. Sign into an existing account, open **Settings → Public trader profile**, set a 3–24 character display name and an optional 160-character bio, and click **Save profile**.
5. Open **Community Chat**. Your display name should show on existing and new messages; the top bar should also show your display name. Other traders' names will update after they save their profiles.
6. Open the chat with two accounts. Click an author's display name: their public profile card should show their display name/bio but never their login email.
7. Refresh and log in on a second device; profile remains saved. Edit the name and verify it updates for older messages.
8. Confirm replies, reactions, @Trader-ID mentions, and unread counts still work.

**Note:** Feature 12's mention tokens remain `@Trader-xxxxxxxx` so old and new mentions keep working. This version shows new display names for chat authors and profile cards; display-name-based @mentions are a separate improvement.

## 3. GitHub branch after local testing

From the existing **GitHub-connected Quantible Website** folder (containing `.git`):

```sh
git status
git switch main
git pull origin main
git switch -c feature/user-profiles
```

From this Feature 13 package, copy into your GitHub-connected project:
- `src/App.tsx` (replace)
- `src/index.css` (replace)
- `FEATURE_13_SUPABASE.sql` (new)
- `FEATURE_13_SETUP.md` (new)

Then:

```sh
npm install
npm run build
git add src/App.tsx src/index.css FEATURE_13_SUPABASE.sql FEATURE_13_SETUP.md
git diff --cached --name-only
git commit -m "Add user profiles and display names"
git push -u origin feature/user-profiles
```

Create a pull request with base `main`, compare `feature/user-profiles`; review and merge. Then:

```sh
git switch main
git pull origin main
npm run build
```

Upload the newly generated `dist` folder through Netlify Deploys. Ensure `.env.local` exists in the build folder and is not pushed to GitHub.

## Limitations and notes
- Public profiles are viewable by **authenticated Quantible users**, not anonymous visitors.
- Profiles are optional. Users who have not saved one still appear with a fallback `Trader-xxxxxxxx` label.
- This is a simulated trading app; no real brokerage credentials or live quotes are added.
- Full Vite build must be verified locally because this packaging environment does not have the required npm dependencies cached.
