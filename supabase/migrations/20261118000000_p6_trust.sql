-- P6 Trust: what happened to my reports, and mutual connections. Idempotent. Down: rollbacks/20261118000000_p6_trust.down.sql
-- No new tables and no new config keys: two read-only RPCs over existing data.

-- What happened to the reports I filed (people, circles, team-up posts, events). The reporter learns only open / no action / action taken;
-- never which sanction, never the admin's note, and never anyone else's report.
create or replace function public.my_report_outcomes(p_limit int default 30)
returns table (kind text, subject text, created_at timestamptz, resolved_at timestamptz, outcome text)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return query
  with r as (
    select 'person'::text as kind, p.full_name as subject, x.created_at, x.resolved_at, x.status, x.action
      from public.reports x join public.profiles p on p.id = x.reported_id where x.reporter_id = me
    union all
    select 'circle', c.name, x.created_at, x.resolved_at, x.status, x.action
      from public.circle_reports x join public.circles c on c.id = x.circle_id where x.reporter_id = me
    union all
    select 'teamup', t.title, x.created_at, x.resolved_at, x.status, x.action
      from public.teamup_reports x join public.teamups t on t.id = x.teamup_id where x.reporter_id = me
    union all
    select 'event', e.title, x.created_at, x.resolved_at, x.status, x.action
      from public.event_reports x join public.events e on e.id = x.event_id where x.reporter_id = me
  )
  select r.kind, r.subject, r.created_at, r.resolved_at,
         case when r.status = 'open' then 'open'
              when r.status = 'dismissed' or r.action = 'restore' then 'no_action'
              else 'action_taken' end
    from r
   order by r.created_at desc
   limit least(greatest(coalesce(p_limit, 30), 1), 50);
end $$;

-- People I am connected to who are also connected to p_other (accepted both ways). Up to 3 names, plus the total.
-- Anyone I have a block with, on either side, and anyone sanctioned is left out. Returns nothing when p_other is me, blocked, or restricted.
create or replace function public.mutual_connections(p_other uuid)
returns table (user_id uuid, full_name text, avatar_url text, total int)
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_other is null or p_other = me or private.is_blocked_pair(me, p_other) or private.is_restricted(p_other) then return; end if;
  perform private.circle_throttle('mutual', 300, interval '1 hour');
  return query
  with mine as (
    select case when c.requester_id = me then c.receiver_id else c.requester_id end as uid
      from public.connections c where c.status = 'accepted' and me in (c.requester_id, c.receiver_id)
  ), theirs as (
    select case when c.requester_id = p_other then c.receiver_id else c.requester_id end as uid
      from public.connections c where c.status = 'accepted' and p_other in (c.requester_id, c.receiver_id)
  ), both_ as (
    select m.uid from mine m join theirs t on t.uid = m.uid
     where m.uid not in (me, p_other)
       and not private.is_blocked_pair(me, m.uid) and not private.is_blocked_pair(p_other, m.uid) and not private.is_restricted(m.uid)
  )
  select p.id, p.full_name, p.avatar_url, (select count(*)::int from both_)
    from both_ b join public.profiles p on p.id = b.uid
   order by p.full_name, p.id
   limit 3;
end $$;

revoke all on function public.my_report_outcomes(int), public.mutual_connections(uuid) from public, anon;
grant execute on function public.my_report_outcomes(int), public.mutual_connections(uuid) to authenticated;
