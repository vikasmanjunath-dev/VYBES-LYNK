drop trigger if exists group_on_message on public.group_messages;
drop function if exists private.group_on_message(), private.group_recipients(text, uuid);
drop function if exists public.group_unread(), public.group_set_notify(text, uuid, boolean), public.group_mark_read(text, uuid);
drop table if exists public.group_reads, public.group_signals;
drop function if exists public.in_group(text, uuid);
-- prune_extra() reverts to the version in 20261125000000 by re-applying that function body.
