-- P2 Vibe match. Idempotent. Down: rollbacks/20261115000000_p2_vibe_match.down.sql
-- One read-only RPC: people you may click with, ranked by what you actually share (interests, vibes, circles, mutual connections), with
-- the facts behind the rank so the app can say WHY. Nothing new is stored. Every fact returned is already visible to the caller:
-- interests / vibes / branch are public profile fields, a shared circle is one both people are in, a mutual count is a number only.
-- Not returned: the score formula inputs of the other person that the caller cannot already see, location, USN, contact details.
-- Deliberately excluded from results: self, blocked pairs, suspended / banned people, anyone with any connection row (pending,
-- accepted or declined), and people who share nothing (a shared year or branch alone never qualifies).
-- Anti-scraping: at most 20 rows per call, offset <= 40 (so 60 rows deep), 120 calls / hour per user.

drop function if exists public.suggested_people(int, int);
create function public.suggested_people(p_limit int default 10, p_offset int default 0)
returns table (
  id uuid, full_name text, branch text, course text, year smallint, age smallint, bio text, avatar_url text,
  interests text[], vibes text[], created_at timestamptz,
  score int, shared_interests text[], shared_vibes text[], shared_circles text[], mutuals int, cross_branch boolean
) language plpgsql volatile security definer set search_path = '' as $$
declare
  me       uuid := auth.uid();
  v_lim    int  := least(greatest(coalesce(p_limit, 10), 1), 20);
  v_off    int  := greatest(coalesce(p_offset, 0), 0);
  v_int    text[];
  v_vibes  text[];
  v_branch text;
  v_year   smallint;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if v_off > 40 then return; end if;
  perform private.circle_throttle('suggest', 120, interval '1 hour');

  select pr.interests, pr.vibes, pr.branch, pr.year into v_int, v_vibes, v_branch, v_year from public.profiles pr where pr.id = me;
  if not found then return; end if;

  return query
  with friends as (
    select case when c.requester_id = me then c.receiver_id else c.requester_id end as f
      from public.connections c
     where c.status = 'accepted' and me in (c.requester_id, c.receiver_id)
  ), good_friends as (
    select f.f from friends f where not private.is_blocked_pair(me, f.f) and not private.is_restricted(f.f)
  ), cand as (
    select p.*,
           array(select i from unnest(p.interests) i where i = any (v_int) order by i)  as s_int,
           array(select v from unnest(p.vibes) v where v = any (v_vibes) order by v)     as s_vibe,
           array(select ci.name from public.circle_members a
                   join public.circle_members b on b.circle_id = a.circle_id and b.user_id = p.id
                   join public.circles ci on ci.id = a.circle_id and ci.status = 'active'
                  where a.user_id = me order by ci.name limit 3)                          as s_circ,
           (select count(*)::int from good_friends gf
             where exists (select 1 from public.connections c2
                            where c2.status = 'accepted'
                              and least(c2.requester_id, c2.receiver_id) = least(gf.f, p.id)
                              and greatest(c2.requester_id, c2.receiver_id) = greatest(gf.f, p.id))) as s_mut
      from public.profiles p
     where p.id <> me
       and not private.is_blocked_pair(me, p.id)
       and not private.is_restricted(p.id)
       and not exists (select 1 from public.connections c
                        where least(c.requester_id, c.receiver_id) = least(me, p.id)
                          and greatest(c.requester_id, c.receiver_id) = greatest(me, p.id))
  )
  select k.id, k.full_name, k.branch, k.course, k.year, k.age, k.bio, k.avatar_url, k.interests, k.vibes, k.created_at,
         (3 * least(cardinality(k.s_int), 5) + 2 * least(cardinality(k.s_vibe), 3) + 4 * cardinality(k.s_circ) + 3 * least(k.s_mut, 3)
          + case when k.year = v_year then 1 else 0 end
          + case when k.branch <> v_branch and (cardinality(k.s_int) + cardinality(k.s_vibe)) > 0 then 2 else 0 end)::int as score,
         k.s_int, k.s_vibe, k.s_circ, k.s_mut,
         (k.branch <> v_branch and (cardinality(k.s_int) + cardinality(k.s_vibe)) > 0) as cross_branch
    from cand k
   where cardinality(k.s_int) + cardinality(k.s_vibe) + cardinality(k.s_circ) + k.s_mut > 0
   order by 12 desc, md5(k.id::text || current_date::text), k.id
   limit v_lim offset v_off;
end $$;

revoke all on function public.suggested_people(int, int) from public, anon;
grant execute on function public.suggested_people(int, int) to authenticated;
