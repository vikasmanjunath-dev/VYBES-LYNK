-- Pilot key results. Read-only: paste into the SQL editor after the pilot starts; changes nothing.
-- Window defaults to the pilot (A-001). Override: set vl.kr_since = '2027-02-08'; set vl.kr_until = '2027-03-08';
-- KR3.x counts person reports only (content reports live in their own tables).
with w as (
  select coalesce(nullif(current_setting('vl.kr_since', true), '')::timestamptz, '2027-02-08 00:00+05:30') s,
         coalesce(nullif(current_setting('vl.kr_until', true), '')::timestamptz, '2027-03-08 00:00+05:30') u
), cohort as (
  select p.id, p.created_at from public.profiles p, w
   where not p.is_demo and p.verification <> 'none' and p.created_at >= w.s and p.created_at < w.u
), activated as (
  select c.id from cohort c where exists (select 1 from public.connections x where
    (x.requester_id = c.id and x.created_at < c.created_at + interval '7 days')
    or (x.receiver_id = c.id and x.status = 'accepted' and x.updated_at < c.created_at + interval '7 days'))
), degree as (
  select c.id, count(x.id) n from cohort c
    left join public.connections x on x.status = 'accepted' and c.id in (x.requester_id, x.receiver_id)
   group by c.id
), acts as (
  select sender_id id, created_at at from public.messages
  union all select sender_id, created_at from public.group_messages
  union all select user_id, created_at from public.event_rsvps
  union all select user_id, joined_at from public.circle_members
  union all select user_id, created_at from public.teamup_responses
  union all select author_id, created_at from public.feed_posts
), wcs as (
  select d.id, d.n from degree d, w where d.n > 0
     and exists (select 1 from acts a where a.id = d.id and a.at >= w.u - interval '7 days' and a.at < w.u)
), rep as (
  select r.created_at, r.resolved_at, r.category, r.status from public.reports r, w where r.created_at >= w.s and r.created_at < w.u
)
select 'KR2.1 verified sign-ups' as kr, count(*)::numeric as value from cohort
union all select 'KR2.2 activation %', round(100.0 * (select count(*) from activated) / nullif((select count(*) from cohort), 0), 1)
union all select 'KR2.3 weekly connected %', round(100.0 * (select count(*) from wcs) / nullif((select count(*) from cohort), 0), 1)
union all select 'KR2.4 median connections', (select percentile_cont(0.5) within group (order by n)::numeric from wcs)
union all select 'KR3.1 median response h', (select round((percentile_cont(0.5) within group (order by extract(epoch from resolved_at - created_at) / 3600))::numeric, 1) from rep where resolved_at is not null)
union all select 'KR3.2 actioned in 72h %', (select round(100.0 * count(*) filter (where resolved_at <= created_at + interval '72 hours') / nullif(count(*), 0), 1) from rep where created_at < now() - interval '72 hours' or resolved_at is not null)
union all select 'KR3.3 client errors', (select coalesce(sum(e.total), 0)::numeric from private.client_errors e, w where e.day >= w.s::date and e.day < w.u::date)
union all select 'GUARD stalking open >24h', (select count(*)::numeric from public.reports where category = 'stalking' and status = 'open' and created_at < now() - interval '24 hours');
