-- Quantible Feature 13: public trader profiles and display names.
-- Run once in Supabase SQL Editor AFTER completing features 6, 11, 12.
-- Profiles contain NO email address, phone number, or other authentication data.

create table if not exists public.quantible_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (
    char_length(display_name) between 3 and 24
    and display_name = btrim(display_name)
    and display_name ~ '^[[:alnum:] _.-]+$'
  ),
  bio text not null default '' check (char_length(bio) <= 160),
  updated_at timestamptz not null default now()
);

create or replace function public.quantible_profiles_update_timestamp()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists quantible_profiles_update_timestamp_trigger on public.quantible_profiles;
create trigger quantible_profiles_update_timestamp_trigger
  before update on public.quantible_profiles
  for each row execute function public.quantible_profiles_update_timestamp();

alter table public.quantible_profiles enable row level security;
revoke all on public.quantible_profiles from anon;
revoke all on public.quantible_profiles from authenticated;
grant select, insert on public.quantible_profiles to authenticated;
grant update on public.quantible_profiles to authenticated;
-- RLS below prevents changing profiles owned by other users.

-- All logged-in traders can view public display names and bios.
drop policy if exists "quantible_profiles_authenticated_read" on public.quantible_profiles;
create policy "quantible_profiles_authenticated_read" on public.quantible_profiles
  for select to authenticated using (true);

-- Traders can only create/edit their own profile.
drop policy if exists "quantible_profiles_insert_self" on public.quantible_profiles;
create policy "quantible_profiles_insert_self" on public.quantible_profiles
  for insert to authenticated with check (id = (select auth.uid()));

drop policy if exists "quantible_profiles_update_self" on public.quantible_profiles;
create policy "quantible_profiles_update_self" on public.quantible_profiles
  for update to authenticated using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Optional live sync; polling in the UI still works if publication not available.
do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'quantible_profiles'
  ) then
    alter publication supabase_realtime add table public.quantible_profiles;
  end if;
end $$;
