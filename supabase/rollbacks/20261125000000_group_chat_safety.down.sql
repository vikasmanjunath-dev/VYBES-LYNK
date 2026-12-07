-- Rollback of 20261125000000_group_chat_safety.sql (group messages, mutes, appeals and device tokens are deleted)
do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.unschedule('vl-prune-extra'); end if; end $$;
drop function if exists public.export_my_data();
alter function private.export_my_data_core() rename to export_my_data;
alter function private.export_my_data() set schema public;
grant execute on function public.export_my_data() to authenticated;
drop trigger if exists push_on_message on public.messages;
drop trigger if exists push_on_request on public.connections;
drop function if exists public.push_claim(int), public.push_done(bigint[], text[]);
drop function if exists private.push_on_message(), private.push_on_request(), private.push_enqueue(uuid, text, text, text);
drop table if exists private.push_outbox;
drop function if exists private.prune_extra();
drop function if exists public.register_device(text, text), public.unregister_device(text);
drop function if exists public.admin_decide_appeal(uuid, text, text), public.admin_appeals(text, int), public.appeal_mine(), public.appeal_submit(text);
drop function if exists public.group_report(uuid, text), public.group_delete(uuid), public.group_list(text, uuid, timestamptz, int), public.group_send(text, uuid, text);
drop function if exists public.list_muted(), public.unmute_user(uuid), public.mute_user(uuid);
drop function if exists private.group_manager(text, uuid, uuid), private.group_member(text, uuid, uuid);
drop table if exists private.device_tokens, private.appeals, public.mutes, public.group_messages;
