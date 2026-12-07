-- Profile milestones: one private RPC with the counts behind a person's badges. Idempotent.
-- Down: rollbacks/20261204000000_milestones.down.sql
-- Only the caller's own numbers; milestones are never shown to others or ranked. Nothing is stored (derived on read).
create or replace function public.my_milestones()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object(
    'connections', (select count(*) from public.connections c where c.status = 'accepted' and me in (c.requester_id, c.receiver_id)),
    'circles',     (select count(*) from public.circle_members m where m.user_id = me),
    'hosted',      (select count(*) from public.events e where e.host_id = me and e.status <> 'hidden'),
    'going',       (select count(*) from public.event_rsvps r where r.user_id = me and r.status = 'going'),
    'checked_in',  (select count(*) from public.event_rsvps r where r.user_id = me and r.checked_in_at is not null),
    'vibe_done',   exists (select 1 from public.vibe_results v where v.user_id = me),
    'verified',    (select p.verification <> 'none' from public.profiles p where p.id = me),
    'filled',      (select coalesce(char_length(btrim(p.bio)), 0) > 0 and cardinality(p.interests) >= 3 and cardinality(p.vibes) >= 1 from public.profiles p where p.id = me));
end $$;
revoke all on function public.my_milestones() from public, anon;
grant execute on function public.my_milestones() to authenticated;
