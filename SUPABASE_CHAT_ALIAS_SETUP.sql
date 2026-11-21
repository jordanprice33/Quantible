-- Quantible: run once in Supabase Dashboard > SQL Editor, after SUPABASE_CHAT_SETUP.sql.
-- Stores the name shown on each chat message: the sender's per-login trader alias
-- (for example Trader-SwiftOtter42) or the @username they chose in Settings.
-- The name is saved with the message, so changing aliases or usernames later does not rename old messages.
alter table public.chat_messages add column if not exists author_alias text;

alter table public.chat_messages drop constraint if exists chat_message_alias_length;
alter table public.chat_messages add constraint chat_message_alias_length
  check (author_alias is null or char_length(author_alias) between 3 and 40);
