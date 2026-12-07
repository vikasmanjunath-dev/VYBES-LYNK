-- Verified-student status (never blocks anything; others just see a red "!" next to an unverified person). Idempotent.
-- Down: rollbacks/20261123000000_verification.down.sql
-- Levels: none < listed (USN is on the uploaded student list) < email (confirmed college e-mail, automatic) ; moderator = approved by a moderator.
-- No-USN path: a first-year (year 1) account may sign up without a USN when usn_verification is 'self_declared'; it adds the USN later (set_usn).

alter table public.profiles add column if not exists verification text not null default 'none'
  check (verification in ('none', 'listed', 'email', 'moderator'));
-- the column is NOT in the column-level SELECT grant list: it is read only through public.verification_status() below

create table if not exists private.verification_requests (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  method        text not null check (method in ('no_college_email', 'no_usn', 'other')),
  note          text not null default '' check (char_length(note) <= 200),
  status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at    timestamptz not null default now(),
  decided_by    uuid,
  decided_at    timestamptz,
  decision_note text check (decision_note is null or char_length(decision_note) <= 200)
);
create unique index if not exists verification_requests_one_pending on private.verification_requests (user_id) where status = 'pending';
create index if not exists verification_requests_status_idx on private.verification_requests (status, created_at);
alter table private.verification_requests enable row level security;
revoke all on private.verification_requests from public, anon, authenticated;

-- ---- recompute one person's automatic level -------------------------------------------------------------------------------------
create or replace function private.refresh_verification(u uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  cur text; v_hash text; v_email text; v_confirmed timestamptz; v_new text := 'none';
  v_dom jsonb := private.cfg('allowed_email_domains');
begin
  select verification, usn_hash into cur, v_hash from public.profiles where id = u;
  if not found or cur = 'moderator' then return; end if;
  select lower(email), email_confirmed_at into v_email, v_confirmed from auth.users where id = u;
  if v_confirmed is not null and jsonb_typeof(v_dom) = 'array' and v_dom ? split_part(coalesce(v_email, ''), '@', 2) then
    v_new := 'email';
  elsif v_hash not like 'pending:%' and v_hash not like 'nousn:%'
        and exists (select 1 from private.usn_roster r
                     where r.usn_hash = v_hash and (r.email_hash is null or r.email_hash = private.email_hash(coalesce(v_email, '')))) then
    v_new := 'listed';
  end if;
  if v_new is distinct from cur then update public.profiles set verification = v_new where id = u; end if;
end $$;
revoke execute on function private.refresh_verification(uuid) from public, anon, authenticated;

create or replace function private.sync_verification()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.refresh_verification(new.id);
  return new;
end $$;
revoke execute on function private.sync_verification() from public, anon, authenticated;

drop trigger if exists zz_sync_verification on auth.users;
create trigger zz_sync_verification after insert or update of email, email_confirmed_at on auth.users
  for each row execute function private.sync_verification();

-- ---- sign-up trigger: adds the no-USN path (everything else as in 20261122000000) ------------------------------------------------
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  meta      jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_email   text  := lower(coalesce(new.email, ''));
  v_domain  text  := split_part(v_email, '@', 2);
  v_domains jsonb := private.cfg('allowed_email_domains');
  v_extra   jsonb := coalesce((select value from private.config where key = 'allowed_emails'), '[]'::jsonb);
  v_usn     text  := upper(trim(coalesce(meta ->> 'usn', '')));
  v_age     smallint := coalesce((meta ->> 'age')::smallint, 0);
  v_year    smallint := coalesce((meta ->> 'year')::smallint, 0);
  v_mode    text  := coalesce(private.cfg('usn_verification') #>> '{}', 'roster');
  v_nousn   boolean := false;
  v_name    text;
  v_hash    text;
  v_tomb    private.banned_usn;
  v_roster  private.usn_roster;
begin
  if coalesce(new.raw_app_meta_data ->> 'provider', '') = 'google' then
    v_name := left(trim(coalesce(nullif(meta ->> 'full_name', ''), nullif(meta ->> 'name', ''), split_part(v_email, '@', 1), 'Student')), 80);
    if char_length(v_name) < 2 then v_name := left(split_part(v_email, '@', 1), 80); end if;
    if char_length(v_name) < 2 then v_name := 'Student'; end if;
    insert into public.profiles (id, full_name, usn_hash, branch, course, year, age, interests, vibes)
    values (new.id, v_name, 'pending:' || new.id::text, 'Unset', 'Unset', 1, null, '{}', '{}');
    insert into public.profile_private (user_id, usn, age, terms_accepted_at) values (new.id, '', 18, null);
    insert into public.presence (user_id) values (new.id);
    return new;
  end if;

  if not (jsonb_typeof(v_extra) = 'array' and v_extra ? v_email) then
    if jsonb_typeof(v_domains) is distinct from 'array' or jsonb_array_length(v_domains) = 0 or not (v_domains ? v_domain) then
      raise exception 'email_domain_not_allowed';
    end if;
  end if;

  -- first-semester students without a USN yet: year 1 only, and only while USNs are self-declared
  v_nousn := coalesce(meta ->> 'no_usn', '') = 'true' and v_year = 1 and v_mode = 'self_declared';

  if v_nousn then
    v_usn := '';
    v_hash := 'nousn:' || new.id::text;
  else
    if v_usn !~ (private.cfg('usn_regex') #>> '{}') then
      raise exception 'invalid_usn';
    end if;
    v_hash := private.usn_hash(v_usn);

    select * into v_tomb from private.banned_usn where usn_hash = v_hash;
    if found and (v_tomb.until is null or v_tomb.until > now()) then
      raise exception 'signup_not_allowed';
    end if;

    if v_mode = 'self_declared' then
      null;
    elsif v_mode = 'mailbox' then
      if split_part(v_email, '@', 1) !~ ('^' || lower(v_usn) || '($|[^a-z0-9])') then raise exception 'usn_not_verified'; end if;
    else
      select * into v_roster from private.usn_roster where usn_hash = v_hash;
      if not found or (v_roster.email_hash is not null and v_roster.email_hash <> private.email_hash(v_email)) then
        raise exception 'usn_not_verified';
      end if;
    end if;
  end if;

  if coalesce(meta ->> 'accepted_terms', '') <> 'true' then
    raise exception 'terms_required';
  end if;

  begin
    insert into public.profiles (id, full_name, usn_hash, branch, course, year, age, interests, vibes)
    values (
      new.id,
      coalesce(meta ->> 'full_name', ''),
      v_hash,
      coalesce(meta ->> 'branch', ''),
      coalesce(meta ->> 'course', ''),
      v_year,
      v_age,
      '{}', '{}'
    );
  exception when unique_violation then
    raise exception 'usn_taken';
  end;

  insert into public.profile_private (user_id, usn, age, terms_accepted_at) values (new.id, v_usn, v_age, now());
  insert into public.presence (user_id) values (new.id);
  return new;
end $$;

-- ---- onboarding RPC (Google accounts): new optional p_no_usn -----------------------------------------------------------------------
drop function if exists public.complete_profile(text, text, text, text, int, int, boolean);
create or replace function public.complete_profile(
  p_full_name text, p_usn text, p_branch text, p_course text, p_year int, p_age int, p_accepted_terms boolean, p_no_usn boolean default false
) returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me     uuid := auth.uid();
  v_name text := left(trim(coalesce(p_full_name, '')), 80);
  v_usn  text := upper(trim(coalesce(p_usn, '')));
  v_mode text := coalesce(private.cfg('usn_verification') #>> '{}', 'roster');
  v_hash text;
  v_tomb private.banned_usn;
  v_roster private.usn_roster;
  v_email text;
  v_nousn boolean := coalesce(p_no_usn, false);
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.profile_private where user_id = me and terms_accepted_at is null) then
    raise exception 'already_onboarded';
  end if;
  if p_accepted_terms is not true then raise exception 'terms_required'; end if;
  if char_length(v_name) < 2 then raise exception 'invalid_name'; end if;
  if p_age is null or p_age < 18 or p_age > 60 then raise exception 'invalid_age'; end if;
  if p_year is null or p_year < 1 or p_year > 6 then raise exception 'invalid_year'; end if;
  if char_length(trim(coalesce(p_branch, ''))) not between 1 and 60 or char_length(trim(coalesce(p_course, ''))) not between 1 and 60 then
    raise exception 'invalid_profile';
  end if;

  if v_nousn then
    if p_year <> 1 or v_mode <> 'self_declared' then raise exception 'invalid_usn'; end if;
    v_usn := '';
    v_hash := 'nousn:' || me::text;
  else
    if v_usn !~ (private.cfg('usn_regex') #>> '{}') then raise exception 'invalid_usn'; end if;
    v_hash := private.usn_hash(v_usn);
    select * into v_tomb from private.banned_usn where usn_hash = v_hash;
    if found and (v_tomb.until is null or v_tomb.until > now()) then raise exception 'signup_not_allowed'; end if;
    if v_mode <> 'self_declared' then
      select lower(email) into v_email from auth.users where id = me;
      if v_mode = 'mailbox' then
        if split_part(coalesce(v_email, ''), '@', 1) !~ ('^' || lower(v_usn) || '($|[^a-z0-9])') then raise exception 'usn_not_verified'; end if;
      else
        select * into v_roster from private.usn_roster where usn_hash = v_hash;
        if not found or (v_roster.email_hash is not null and v_roster.email_hash <> private.email_hash(coalesce(v_email, ''))) then
          raise exception 'usn_not_verified';
        end if;
      end if;
    end if;
  end if;

  begin
    update public.profiles
       set full_name = v_name, usn_hash = v_hash, branch = trim(p_branch), course = trim(p_course), year = p_year, age = p_age, updated_at = now()
     where id = me;
  exception when unique_violation then
    raise exception 'usn_taken';
  end;
  update public.profile_private set usn = v_usn, age = p_age, terms_accepted_at = now() where user_id = me;
  perform private.refresh_verification(me);
end $$;

-- ---- add a USN later (students who joined without one) ------------------------------------------------------------------------------
create or replace function public.set_usn(p_usn text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_usn text := upper(trim(coalesce(p_usn, '')));
  v_mode text := coalesce(private.cfg('usn_verification') #>> '{}', 'roster');
  v_hash text; v_tomb private.banned_usn; v_roster private.usn_roster; v_email text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if not exists (select 1 from public.profiles where id = me and usn_hash like 'nousn:%') then raise exception 'already_has_usn'; end if;
  if v_usn !~ (private.cfg('usn_regex') #>> '{}') then raise exception 'invalid_usn'; end if;
  v_hash := private.usn_hash(v_usn);
  select * into v_tomb from private.banned_usn where usn_hash = v_hash;
  if found and (v_tomb.until is null or v_tomb.until > now()) then raise exception 'signup_not_allowed'; end if;
  if v_mode <> 'self_declared' then
    select lower(email) into v_email from auth.users where id = me;
    if v_mode = 'mailbox' then
      if split_part(coalesce(v_email, ''), '@', 1) !~ ('^' || lower(v_usn) || '($|[^a-z0-9])') then raise exception 'usn_not_verified'; end if;
    else
      select * into v_roster from private.usn_roster where usn_hash = v_hash;
      if not found or (v_roster.email_hash is not null and v_roster.email_hash <> private.email_hash(coalesce(v_email, ''))) then
        raise exception 'usn_not_verified';
      end if;
    end if;
  end if;
  begin
    update public.profiles set usn_hash = v_hash, updated_at = now() where id = me;
  exception when unique_violation then
    raise exception 'usn_taken';
  end;
  update public.profile_private set usn = v_usn where user_id = me;
  perform private.refresh_verification(me);
end $$;

-- ---- reading status ------------------------------------------------------------------------------------------------------------------
create or replace function public.verification_status(p_ids uuid[])
returns table (id uuid, verification text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.verification
    from public.profiles p
   where p.id = any ((coalesce(p_ids, '{}'::uuid[]))[1:100])
     and auth.uid() is not null
     and (p.id = auth.uid() or (not private.is_blocked_pair(auth.uid(), p.id) and not private.is_restricted(p.id)))
$$;

create or replace function public.my_verification()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select jsonb_build_object(
    'verification', p.verification,
    'has_usn', p.usn_hash not like 'nousn:%' and p.usn_hash not like 'pending:%',
    'request', (select to_jsonb(x) from (
                  select q.id, q.method, q.status, q.created_at, q.decision_note
                    from private.verification_requests q where q.user_id = me order by q.created_at desc limit 1) x))
    into r from public.profiles p where p.id = me;
  return r;
end $$;

-- ---- "ask a moderator" ---------------------------------------------------------------------------------------------------------------
create or replace function public.request_verification(p_method text, p_note text default '')
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_note text := left(trim(coalesce(p_note, '')), 200); v_cur text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_method not in ('no_college_email', 'no_usn', 'other') then raise exception 'invalid_request'; end if;
  select verification into v_cur from public.profiles where id = me;
  if v_cur in ('email', 'moderator') then raise exception 'already_verified'; end if;
  if exists (select 1 from private.verification_requests where user_id = me and status = 'pending') then raise exception 'already_pending'; end if;
  if (select count(*) from private.verification_requests where user_id = me and created_at > now() - interval '7 days') >= 3 then
    raise exception 'rate_limited';
  end if;
  insert into private.verification_requests (user_id, method, note) values (me, p_method, v_note);
end $$;

create or replace function public.admin_verification_requests(p_status text default 'pending', p_limit int default 50)
returns table (id uuid, user_id uuid, full_name text, branch text, year smallint, method text, note text, status text,
               created_at timestamptz, decided_at timestamptz, decision_note text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
  select q.id, q.user_id, p.full_name, p.branch, p.year, q.method, q.note, q.status, q.created_at, q.decided_at, q.decision_note
    from private.verification_requests q join public.profiles p on p.id = q.user_id
   where (p_status is null or p_status = 'all' or q.status = p_status)
   order by q.created_at asc
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;

create or replace function public.admin_decide_verification(p_id uuid, p_approve boolean, p_note text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); q private.verification_requests; v_note text := nullif(left(trim(coalesce(p_note, '')), 200), '');
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  select * into q from private.verification_requests where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  if q.status <> 'pending' then raise exception 'invalid_transition'; end if;
  if q.user_id = me then raise exception 'forbidden'; end if;
  update private.verification_requests
     set status = case when p_approve then 'approved' else 'rejected' end, decided_by = me, decided_at = now(), decision_note = v_note
   where id = p_id;
  if p_approve then update public.profiles set verification = 'moderator' where id = q.user_id; end if;
end $$;

revoke all on function public.complete_profile(text, text, text, text, int, int, boolean, boolean) from public, anon;
revoke all on function public.set_usn(text) from public, anon;
revoke all on function public.verification_status(uuid[]) from public, anon;
revoke all on function public.my_verification() from public, anon;
revoke all on function public.request_verification(text, text) from public, anon;
revoke all on function public.admin_verification_requests(text, int) from public, anon;
revoke all on function public.admin_decide_verification(uuid, boolean, text) from public, anon;
grant execute on function public.complete_profile(text, text, text, text, int, int, boolean, boolean) to authenticated;
grant execute on function public.set_usn(text) to authenticated;
grant execute on function public.verification_status(uuid[]) to authenticated;
grant execute on function public.my_verification() to authenticated;
grant execute on function public.request_verification(text, text) to authenticated;
grant execute on function public.admin_verification_requests(text, int) to authenticated;
grant execute on function public.admin_decide_verification(uuid, boolean, text) to authenticated;

-- existing accounts
select private.refresh_verification(id) from public.profiles;
