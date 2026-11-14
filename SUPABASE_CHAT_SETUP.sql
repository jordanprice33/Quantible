-- Quantible: run once in Supabase Dashboard > SQL Editor.
-- Chat is accessible to authenticated accounts only. Never use a service-role key in the browser.
create table if not exists public.chat_rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint chat_room_valid_name check (name ~ '^[a-z0-9][a-z0-9-]{2,39}$')
);
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  constraint chat_message_length check (char_length(btrim(body)) between 1 and 1000)
);
create index if not exists chat_messages_room_time_idx on public.chat_messages(room_id, created_at desc);

alter table public.chat_rooms enable row level security;
alter table public.chat_messages enable row level security;

-- Create narrow policies for signed-in users; do not allow updating author IDs or messages.
drop policy if exists "chat rooms read" on public.chat_rooms;
create policy "chat rooms read" on public.chat_rooms for select to authenticated using (true);
drop policy if exists "chat rooms create" on public.chat_rooms;
create policy "chat rooms create" on public.chat_rooms for insert to authenticated with check (created_by = (select auth.uid()));
drop policy if exists "chat messages read" on public.chat_messages;
create policy "chat messages read" on public.chat_messages for select to authenticated using (true);
drop policy if exists "chat messages create" on public.chat_messages;
create policy "chat messages create" on public.chat_messages for insert to authenticated
  with check (author_id = (select auth.uid()));

-- All default rooms are shared. Only authenticated users can read their content.
insert into public.chat_rooms (name) values
  ('stocks-general'), ('tech-pennies'), ('crypto-discussions'), ('beginner-help')
on conflict (name) do nothing;

-- Allow Postgres Changes live subscriptions, if the tables are not already published.
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname='public' and tablename='chat_rooms') then
    alter publication supabase_realtime add table public.chat_rooms;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname='public' and tablename='chat_messages') then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end $$;
