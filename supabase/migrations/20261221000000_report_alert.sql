-- Moderators get a push when a person is reported (KR3.1). No names or reason in the message.
-- One waiting alert per moderator: a burst of reports does not become a burst of pushes.
create or replace function private.push_on_report()
returns trigger language plpgsql security definer set search_path = '' as $$
declare a record;
begin
  for a in select x.user_id from private.admins x
            where x.user_id not in (new.reporter_id, new.reported_id) and private.admin_can_user(x.user_id, new.reported_id)
  loop
    if not exists (select 1 from private.push_outbox o where o.user_id = a.user_id and o.url = '/admin' and o.sent_at is null) then
      perform private.push_enqueue(a.user_id, 'New report', 'Open the moderator area to review it', '/admin');
    end if;
  end loop;
  return new;
end $$;
revoke all on function private.push_on_report() from public, anon, authenticated;

drop trigger if exists push_on_report on public.reports;
create trigger push_on_report after insert on public.reports for each row execute function private.push_on_report();
