-- Google sign-in. Idempotent. Down: rollbacks/20261122000000_google_signin.down.sql
-- A Google account gets a placeholder profile on first sign-in (profile_private.terms_accepted_at stays NULL = "not onboarded").
-- A not-onboarded account is treated like a restricted one: invisible to everyone else and unable to call guarded RPCs, until it
-- finishes public.complete_profile() (name, USN, branch, course, year, age 18+, terms).

-- cfg() serves an allow-list of keys; 'allowed_emails' (added in 20261121000000) belongs on it.
create or replace function private.cfg(k text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select value from private.config
   where key = k
     and k = any (array['allowed_email_domains', 'allowed_emails', 'usn_regex', 'campus_bounds', 'request_rate_limit_per_hour',
                        'report_rate_limit_per_hour', 'decline_cooldown_hours', 'active_window_seconds', 'usn_verification',
                        'avatar_url_prefix', 'map_coarse_decimals', 'report_evidence_retention_days', 'search_calls_per_hour',
                        'search_rows_per_hour', 'search_max_offset', 'export_per_hour', 'chat_retention_days',
                        'presence_max_speed_mps', 'presence_min_jump_m', 'presence_unverified_minutes',
                        'circle_max_owned', 'circle_max_joined', 'circle_max_members', 'circle_create_per_day', 'circle_actions_per_hour'])
$$;

create or replace function private.is_restricted(u uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.sanctions
     where user_id = u
       and (status = 'banned' or (status = 'suspended' and (until is null or until > now())))
  ) or exists (
    select 1 from public.profile_private pp where pp.user_id = u and pp.terms_accepted_at is null
  )
$$;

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
  v_mode    text  := coalesce(private.cfg('usn_verification') #>> '{}', 'roster');
  v_name    text;
  v_hash    text;
  v_tomb    private.banned_usn;
  v_roster  private.usn_roster;
begin
  -- Google (provider is set server-side in raw_app_meta_data, a client cannot forge it): placeholder profile, finished in complete_profile()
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
      coalesce((meta ->> 'year')::smallint, 0),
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

create or replace function public.needs_onboarding()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profile_private pp where pp.user_id = auth.uid() and pp.terms_accepted_at is null)
$$;

create or replace function public.complete_profile(
  p_full_name text, p_usn text, p_branch text, p_course text, p_year int, p_age int, p_accepted_terms boolean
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
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.profile_private where user_id = me and terms_accepted_at is null) then
    raise exception 'already_onboarded';
  end if;
  if p_accepted_terms is not true then raise exception 'terms_required'; end if;
  if char_length(v_name) < 2 then raise exception 'invalid_name'; end if;
  if v_usn !~ (private.cfg('usn_regex') #>> '{}') then raise exception 'invalid_usn'; end if;
  if p_age is null or p_age < 18 or p_age > 60 then raise exception 'invalid_age'; end if;
  if p_year is null or p_year < 1 or p_year > 6 then raise exception 'invalid_year'; end if;
  if char_length(trim(coalesce(p_branch, ''))) not between 1 and 60 or char_length(trim(coalesce(p_course, ''))) not between 1 and 60 then
    raise exception 'invalid_profile';
  end if;
  v_hash := private.usn_hash(v_usn);

  select * into v_tomb from private.banned_usn where usn_hash = v_hash;
  if found and (v_tomb.until is null or v_tomb.until > now()) then raise exception 'signup_not_allowed'; end if;

  if v_mode = 'self_declared' then
    null;
  else
    -- roster / mailbox modes still apply to Google accounts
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
    update public.profiles
       set full_name = v_name, usn_hash = v_hash, branch = trim(p_branch), course = trim(p_course), year = p_year, age = p_age, updated_at = now()
     where id = me;
  exception when unique_violation then
    raise exception 'usn_taken';
  end;
  update public.profile_private set usn = v_usn, age = p_age, terms_accepted_at = now() where user_id = me;
end $$;

revoke all on function public.needs_onboarding() from public, anon;
revoke all on function public.complete_profile(text, text, text, text, int, int, boolean) from public, anon;
grant execute on function public.needs_onboarding() to authenticated;
grant execute on function public.complete_profile(text, text, text, text, int, int, boolean) to authenticated;
