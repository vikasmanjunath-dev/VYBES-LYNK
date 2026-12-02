-- =====================================================================
-- VYBES LYNK - G1-A: sanctions survive deletion, sign-up verification (audit 2026-11-10)
-- Findings: Sa-01, Sa-04, S-03, S-04, S-08 (+ S-05 pepper no longer readable through cfg()).
-- Idempotent: safe to apply twice. Down script: supabase/rollbacks/20261111000000_g1_sanctions_signup.down.sql
-- =====================================================================

-- ---- config ----------------------------------------------------------
insert into private.config (key, value) values
  -- how a USN is checked at sign-up: 'roster' (default) | 'mailbox' | 'self_declared'
  ('usn_verification',              '"roster"'::jsonb),
  -- how long minimal report evidence is kept after a sanctioned user deletes their account
  ('report_evidence_retention_days', '365'::jsonb)
on conflict (key) do nothing;

-- Secrets are no longer readable through cfg() (the pepper used to be reachable by every helper that can call cfg()).
create or replace function private.cfg_secret(k text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select value from private.config where key = k
$$;
revoke execute on function private.cfg_secret(text) from public, anon, authenticated;

create or replace function private.cfg(k text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select value from private.config where key = k and key <> 'usn_pepper'
$$;

create or replace function private.usn_hash(p_usn text)
returns text language sql stable security definer set search_path = '' as $$
  select encode(
    extensions.digest((private.cfg_secret('usn_pepper') #>> '{}') || upper(trim(p_usn)), 'sha256'),
    'hex')
$$;

create or replace function private.email_hash(p_email text)
returns text language sql stable security definer set search_path = '' as $$
  select encode(
    extensions.digest((private.cfg_secret('usn_pepper') #>> '{}') || 'email:' || lower(trim(p_email)), 'sha256'),
    'hex')
$$;
revoke execute on function private.email_hash(text) from public, anon, authenticated;

-- ---- Sa-01: ban fingerprint + minimal report evidence outlive the account ---
-- Legal basis (DRAFT, counsel to confirm): legitimate use for safety / preventing repeat abuse (DPDP s.7 / s.17 style exemptions).
-- Only a keyed hash of the USN is kept (no name, email, photo, messages, location). Permanent bans are kept while the ban stands;
-- suspensions only until they expire; report evidence for report_evidence_retention_days.
create table if not exists private.banned_usn (
  usn_hash   text primary key,
  until      timestamptz,                       -- null = permanent
  reason     text check (reason is null or char_length(reason) <= 500),
  created_at timestamptz not null default now()
);
create table if not exists private.report_evidence (
  id          uuid primary key default gen_random_uuid(),
  usn_hash    text not null,
  report_id   uuid not null unique,             -- original report id (no reporter identity is kept)
  reason      text not null,
  reported_at timestamptz not null,
  retain_until timestamptz not null
);
create index if not exists report_evidence_usn_idx on private.report_evidence (usn_hash);
create index if not exists report_evidence_expiry_idx on private.report_evidence (retain_until);
alter table private.banned_usn      enable row level security;
alter table private.report_evidence enable row level security;
revoke all on private.banned_usn, private.report_evidence from public, anon, authenticated;

-- BEFORE DELETE on auth.users so the snapshot happens before any cascade (deterministic, covers dashboard deletes too).
create or replace function private.preserve_sanction_on_delete()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  s private.sanctions;
  h text;
  days int := coalesce((private.cfg('report_evidence_retention_days') #>> '{}')::int, 365);
begin
  select * into s from private.sanctions where user_id = old.id;
  if found and (s.status = 'banned' or (s.status = 'suspended' and (s.until is null or s.until > now()))) then
    select usn_hash into h from public.profiles where id = old.id;
    if h is not null then
      insert into private.banned_usn (usn_hash, until, reason)
      values (h, case when s.status = 'banned' then null else s.until end, s.note)
      on conflict (usn_hash) do update
        set until = case when excluded.until is null or private.banned_usn.until is null then null
                         else greatest(excluded.until, private.banned_usn.until) end,
            reason = excluded.reason;
      insert into private.report_evidence (usn_hash, report_id, reason, reported_at, retain_until)
      select h, r.id, r.reason, r.created_at, now() + make_interval(days => days)
        from public.reports r where r.reported_id = old.id
      on conflict (report_id) do nothing;
    end if;
  end if;
  return old;
end $$;
revoke execute on function private.preserve_sanction_on_delete() from public, anon, authenticated;
drop trigger if exists auth_users_preserve_sanction on auth.users;
create trigger auth_users_preserve_sanction before delete on auth.users
  for each row execute function private.preserve_sanction_on_delete();

create or replace function private.prune_expired()
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from private.report_evidence where retain_until < now();
  delete from private.banned_usn where until is not null and until < now();
end $$;
revoke execute on function private.prune_expired() from public, anon, authenticated;

-- ---- S-04: USN roster ------------------------------------------------
-- Rows hold keyed hashes only. email_hash is optional: when present the sign-up mailbox must match it (strong binding).
create table if not exists private.usn_roster (
  usn_hash    text primary key,
  email_hash  text,
  batch       text,
  imported_at timestamptz not null default now()
);
alter table private.usn_roster enable row level security;
revoke all on private.usn_roster from public, anon, authenticated;

-- p_rows: [{"usn":"1MS21CS001","email":"optional@college.edu"}, ...]  Returns (imported, skipped_invalid).
create or replace function private.import_usn_roster(p_rows jsonb, p_batch text default null)
returns table (imported int, skipped int) language plpgsql security definer set search_path = '' as $$
declare
  r jsonb; v_usn text; v_email text; ok int := 0; bad int := 0;
  rx text := private.cfg('usn_regex') #>> '{}';
begin
  if jsonb_typeof(p_rows) <> 'array' then raise exception 'invalid_roster'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    v_usn := upper(trim(coalesce(r ->> 'usn', '')));
    v_email := nullif(lower(trim(coalesce(r ->> 'email', ''))), '');
    if v_usn !~ rx or (v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+$') then bad := bad + 1; continue; end if;
    insert into private.usn_roster (usn_hash, email_hash, batch)
    values (private.usn_hash(v_usn), case when v_email is null then null else private.email_hash(v_email) end, p_batch)
    on conflict (usn_hash) do update set email_hash = excluded.email_hash, batch = excluded.batch, imported_at = now();
    ok := ok + 1;
  end loop;
  return query select ok, bad;
end $$;
revoke execute on function private.import_usn_roster(jsonb, text) from public, anon, authenticated;

-- Admin-facing wrapper (an admin pastes the registrar's list in the admin tool / SQL editor). Max 5000 rows per call.
create or replace function public.admin_import_roster(p_rows jsonb, p_batch text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare n int; b int;
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 5000 then raise exception 'invalid_roster'; end if;
  select imported, skipped into n, b from private.import_usn_roster(p_rows, p_batch);
  return jsonb_build_object('imported', n, 'skipped', b);
end $$;
revoke execute on function public.admin_import_roster(jsonb, text) from public, anon;
grant execute on function public.admin_import_roster(jsonb, text) to authenticated;

-- ---- Sign-up gate: fail-closed domain list, ban check (generic error), USN verification ----
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  meta      jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_email   text  := lower(coalesce(new.email, ''));
  v_domain  text  := split_part(v_email, '@', 2);
  v_domains jsonb := private.cfg('allowed_email_domains');
  v_usn     text  := upper(trim(coalesce(meta ->> 'usn', '')));
  v_age     smallint := coalesce((meta ->> 'age')::smallint, 0);
  v_mode    text  := coalesce(private.cfg('usn_verification') #>> '{}', 'roster');
  v_hash    text;
  v_tomb    private.banned_usn;
  v_roster  private.usn_roster;
begin
  -- S-08: an empty / malformed allow-list means nobody may sign up
  if jsonb_typeof(v_domains) is distinct from 'array' or jsonb_array_length(v_domains) = 0 or not (v_domains ? v_domain) then
    raise exception 'email_domain_not_allowed';
  end if;
  if v_usn !~ (private.cfg('usn_regex') #>> '{}') then
    raise exception 'invalid_usn';
  end if;
  v_hash := private.usn_hash(v_usn);

  -- Sa-01: a banned / suspended USN cannot come back with a new mailbox (deliberately generic message)
  select * into v_tomb from private.banned_usn where usn_hash = v_hash;
  if found and (v_tomb.until is null or v_tomb.until > now()) then
    raise exception 'signup_not_allowed';
  end if;

  -- S-04: the USN must be real. Unknown modes behave like 'roster' (fail closed).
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

-- ---- S-03: no anonymous USN oracle (sign-up reports problems from the server-side check instead) ----
revoke execute on function public.usn_available(text) from anon;

-- ---- Sa-04: restricted users cannot edit their profile, file reports or read contact details ----
-- Decision: restricted users MAY still delete their account, export their data, unconnect, block, cancel, stop sharing
-- and go ghost (privacy / safety actions). The ban fingerprint above stops them coming back.
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid() and not private.is_restricted(auth.uid()))
  with check (id = auth.uid());

create or replace function public.report_user(p_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_limit int := (private.cfg('report_rate_limit_per_hour') #>> '{}')::int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_id is null or p_id = me then raise exception 'self_request'; end if;
  if not exists (select 1 from public.profiles where id = p_id) then raise exception 'unavailable'; end if;
  if (select count(*) from public.reports
       where reporter_id = me and created_at > now() - interval '1 hour') >= v_limit then
    raise exception 'rate_limited';
  end if;
  insert into public.reports (reporter_id, reported_id, reason) values (me, p_id, trim(p_reason));
end $$;

create or replace function public.get_connection_contacts(p_other uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_pp public.profile_private;
  v_email text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if not exists (
    select 1 from public.connections
     where status = 'accepted'
       and least(requester_id, receiver_id) = least(me, p_other)
       and greatest(requester_id, receiver_id) = greatest(me, p_other)
  ) or private.is_blocked_pair(me, p_other) then
    return '{}'::jsonb;
  end if;
  select * into v_pp from public.profile_private where user_id = p_other;
  if not found then return '{}'::jsonb; end if;
  if v_pp.share_email then select email into v_email from auth.users where id = p_other; end if;
  return jsonb_strip_nulls(jsonb_build_object(
    'email', v_email,
    'phone', case when v_pp.share_phone then v_pp.phone end,
    'usn',   case when v_pp.share_usn then v_pp.usn end
  ));
end $$;
