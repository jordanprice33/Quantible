-- Quantible Feature 12. Run after Feature 6 (Chat) and Feature 11 (Unread).
-- Keeps all existing rooms, messages and read receipts.
-- Execute as project owner in Supabase SQL Editor.

alter table public.chat_messages
  add column if not exists reply_to uuid references public.chat_messages(id) on delete set null;
alter table public.chat_messages
  add column if not exists mention_ids uuid[] not null default '{}'::uuid[];

-- Limit the count of tagged accounts, and require replies in the same room.
create or replace function public.quantible_validate_chat_reply()
returns trigger language plpgsql set search_path = '' as $$
begin
  if cardinality(new.mention_ids) > 10 then
    raise exception 'Too many mentions';
  end if;
  if new.reply_to is not null and not exists (
    select 1 from public.chat_messages parent
    where parent.id = new.reply_to and parent.room_id = new.room_id
  ) then
    raise exception 'Reply must reference a message in the same room';
  end if;
  return new;
end;
$$;
drop trigger if exists quantible_validate_chat_reply_trigger on public.chat_messages;
create trigger quantible_validate_chat_reply_trigger
  before insert or update of reply_to, room_id, mention_ids
  on public.chat_messages for each row
  execute function public.quantible_validate_chat_reply();

create index if not exists chat_messages_reply_to_idx on public.chat_messages(reply_to);

create table if not exists public.chat_reactions (
  message_id uuid not null references public.chat_messages(id) on delete cascade,
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null check (emoji in ('👍', '❤️', '😂', '🔥')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);
create index if not exists chat_reactions_room_idx on public.chat_reactions(room_id);

-- Do not let a reaction claim a room different from its parent message.
create or replace function public.quantible_validate_chat_reaction()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1 from public.chat_messages m where m.id = new.message_id and m.room_id = new.room_id
  ) then
    raise exception 'Reaction must reference a message in the same room';
  end if;
  return new;
end;
$$;
drop trigger if exists quantible_validate_chat_reaction_trigger on public.chat_reactions;
create trigger quantible_validate_chat_reaction_trigger
  before insert or update of message_id, room_id
  on public.chat_reactions for each row
  execute function public.quantible_validate_chat_reaction();

alter table public.chat_reactions enable row level security;
revoke all on public.chat_reactions from anon;
grant select, insert, delete on public.chat_reactions to authenticated;
-- Feature 6 already has insert/select RLS policies for chat_messages.
-- Preserve those policies and allow reading the two new columns.
grant select, insert on public.chat_messages to authenticated;

drop policy if exists "chat reactions read" on public.chat_reactions;
create policy "chat reactions read" on public.chat_reactions
  for select to authenticated using (true);
drop policy if exists "chat reactions add own" on public.chat_reactions;
create policy "chat reactions add own" on public.chat_reactions
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "chat reactions remove own" on public.chat_reactions;
create policy "chat reactions remove own" on public.chat_reactions
  for delete to authenticated using (user_id = (select auth.uid()));

-- Existing chat_messages Realtime publication remains enabled.
-- Enable reaction changes, but never publish a table twice.
do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_reactions'
  ) then
    alter publication supabase_realtime add table public.chat_reactions;
  end if;
end $$;

-- Safety: the UI displays Trader-ID mentions. Mention IDs are saved with
-- each message for highlighting; they count in existing unread-message badges.
-- A dedicated mention-only notification inbox is not included in Feature 12.
