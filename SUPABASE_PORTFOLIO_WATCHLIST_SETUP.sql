-- Feature 8: private, per-user Quantible snapshots (educational virtual-money data).
-- Run in Supabase SQL Editor, once. Does not modify existing auth/chat tables.
create table if not exists public.quantible_account_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null,
  version bigint not null default 1 check (version >= 1),
  updated_at timestamptz not null default now()
);
create table if not exists public.quantible_watchlist_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null,
  version bigint not null default 1 check (version >= 1),
  updated_at timestamptz not null default now()
);

alter table public.quantible_account_state enable row level security;
alter table public.quantible_watchlist_state enable row level security;

-- Restrict SQL grants to signed-in accounts. RLS adds per-user isolation.
revoke all on public.quantible_account_state from anon;
revoke all on public.quantible_watchlist_state from anon;
grant usage on schema public to authenticated;
grant select, insert, update on public.quantible_account_state to authenticated;
grant select, insert, update on public.quantible_watchlist_state to authenticated;

create policy "Account owner can read" on public.quantible_account_state
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Account owner can create" on public.quantible_account_state
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Account owner can update" on public.quantible_account_state
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Watchlist owner can read" on public.quantible_watchlist_state
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Watchlist owner can create" on public.quantible_watchlist_state
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Watchlist owner can update" on public.quantible_watchlist_state
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
