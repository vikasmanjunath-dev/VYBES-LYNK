-- Placement and internship boards: four new board kinds (internship = an opening, referral = a referral or tip, interview = an interview experience,
-- seeking = looking for an internship). Same expiry, reports and moderation as every other board. Extra rules for these kinds:
-- no links / handles / phone numbers, no pay-to-apply wording (scam_risk), and openings need a verified student (or a moderator). Idempotent.
-- Down: rollbacks/20261207000000_career_boards.down.sql
alter table public.board_posts drop constraint if exists board_posts_kind_check;
alter table public.board_posts add constraint board_posts_kind_check
  check (kind in ('lost', 'found', 'ride_offer', 'ride_need', 'notes', 'mentor_offer', 'mentor_ask', 'study_now', 'canteen_split', 'skill_swap', 'internship', 'referral', 'interview', 'seeking'));

-- fees, deposits, chat-app and money-handling wording that real placement offices never use
create or replace function private.career_scam(t text)
returns boolean language sql immutable set search_path = '' as $$
  select t ~* '((registration|processing|security|training|joining|refundable|application|kit)\s*(fee|fees|deposit|charge|charges)|\mpay\M.{0,24}(rs\.?|inr|\u20b9|\d{3,})|whatsapp|telegram|guaranteed\s+(job|placement|selection)|aadhaar|\motp\M|work\s*from\s*home.{0,30}earn|\mearn\s+(rs|\u20b9|\d))'
$$;
revoke all on function private.career_scam(text) from public, anon, authenticated;

create or replace function public.board_list(
  p_kind text default null, p_query text default null, p_scope text default 'all',
  p_limit int default 30, p_offset int default 0, p_id uuid default null)
returns table (id uuid, kind text, title text, details text, place text, subject text, when_at timestamptz, status text, expires_at timestamptz,
               created_at timestamptz, author_id uuid, author_name text, author_avatar text, author_branch text, author_year smallint, is_mine boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_q text := nullif(left(private.circle_text(p_query), 40), '');
  v_max_off int := (private.cfg('search_max_offset') #>> '{}')::int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_scope is not null and p_scope not in ('all', 'mine') then raise exception 'invalid_action'; end if;
  if p_kind is not null and p_kind not in ('lost', 'found', 'ride_offer', 'ride_need', 'notes', 'mentor_offer', 'mentor_ask', 'study_now', 'canteen_split', 'skill_swap', 'internship', 'referral', 'interview', 'seeking') then raise exception 'invalid_action'; end if;
  return query
  select v.id, v.kind, v.title, v.details, v.place, v.subject, v.when_at, v.status, v.expires_at, v.created_at, v.author_id, v.author_name,
         v.author_avatar, v.author_branch, v.author_year, v.is_mine
    from private.board_view(me) v
   where (p_id is null or v.id = p_id)
     and (p_id is not null or coalesce(p_scope, 'all') = 'mine' and v.is_mine or coalesce(p_scope, 'all') = 'all' and v.status = 'open')
     and (p_kind is null or v.kind = p_kind)
     and (v_q is null or v.title ilike '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%'
                      or v.subject ilike '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%'
                      or v.place ilike '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%')
   order by (v.status = 'open') desc, v.created_at desc, v.id
   limit least(greatest(coalesce(p_limit, 30), 1), 50)
   offset least(greatest(coalesce(p_offset, 0), 0), v_max_off);
end $$;

create or replace function public.board_create(p_kind text, p_title text, p_details text default '', p_place text default '', p_subject text default '',
                                               p_when_at timestamptz default null, p_days int default null)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_title text := left(private.circle_text(p_title), 120);
  v_details text := left(trim(private.circle_text(p_details, true)), 600);
  v_place text := left(private.circle_text(p_place), 80);
  v_subject text := left(private.circle_text(p_subject), 60);
  v_days int := coalesce(p_days, private.board_limit('days_default'));
  v_id uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_kind is null or p_kind not in ('lost', 'found', 'ride_offer', 'ride_need', 'notes', 'mentor_offer', 'mentor_ask', 'study_now', 'canteen_split', 'skill_swap', 'internship', 'referral', 'interview', 'seeking')
     or char_length(v_title) not between 4 and 80 or char_length(v_details) > 400 or char_length(v_place) > 40 or char_length(v_subject) > 30
     or v_days not between 1 and private.board_limit('days_max')
     or (p_when_at is not null and (p_kind not in ('ride_offer', 'ride_need', 'canteen_split') or p_when_at < now() - interval '1 hour' or p_when_at > now() + interval '30 days'))
     or (p_kind in ('notes', 'mentor_offer', 'mentor_ask', 'study_now', 'skill_swap', 'internship', 'referral', 'interview', 'seeking') and v_subject = '')
  then raise exception 'invalid_board_post'; end if;
  if p_kind in ('internship', 'referral', 'interview', 'seeking') then
    if private.feed_unsafe(v_title || ' ' || v_details || ' ' || v_place || ' ' || v_subject) then raise exception 'contact_info'; end if;
    if private.career_scam(v_title || ' ' || v_details || ' ' || v_place || ' ' || v_subject) then raise exception 'scam_risk'; end if;
    if p_kind = 'internship' and not private.is_admin(me) and coalesce((select p.verification from public.profiles p where p.id = me), 'none') = 'none' then raise exception 'verify_first'; end if;
  end if;
  if p_kind = 'mentor_offer' and (select year from public.profiles where id = me) < private.board_limit('mentor_min_year') then
    raise exception 'mentor_year';
  end if;
  perform private.circle_throttle('board_create', private.board_limit('creates_per_day'), interval '24 hours');
  if (select count(*) from public.board_posts where author_id = me and status = 'open' and expires_at > now()) >= private.board_limit('open_posts') then
    raise exception 'board_limit';
  end if;
  insert into public.board_posts (author_id, kind, title, details, place, subject, when_at, expires_at)
  values (me, p_kind, v_title, v_details, v_place, v_subject, p_when_at, now() + make_interval(days => v_days)) returning board_posts.id into v_id;
  return v_id;
end $$;

