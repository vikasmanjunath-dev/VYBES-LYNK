-- DOWN for 20261111000000_g1_sanctions_signup.sql : restores the init-schema behaviour.
-- WARNING: drops private.banned_usn / report_evidence / usn_roster (ban fingerprints and the roster are lost).
drop trigger if exists auth_users_preserve_sanction on auth.users;
create or replace function private.cfg(k text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select value from private.config where key = k
$$;
create or replace function private.usn_hash(p_usn text)
returns text language sql stable security definer set search_path = '' as $$
  select encode(
    extensions.digest((private.cfg('usn_pepper') #>> '{}') || upper(trim(p_usn)), 'sha256'),
    'hex')
$$;
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  meta     jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_domain text  := lower(split_part(coalesce(new.email, ''), '@', 2));
  v_domains jsonb := private.cfg('allowed_email_domains');
  v_usn    text  := upper(trim(coalesce(meta ->> 'usn', '')));
  v_age    smallint := coalesce((meta ->> 'age')::smallint, 0);
begin
  if jsonb_array_length(v_domains) > 0 and not (v_domains ? v_domain) then
    raise exception 'email_domain_not_allowed';
  end if;
  if v_usn !~ (private.cfg('usn_regex') #>> '{}') then
    raise exception 'invalid_usn';
  end if;
  if coalesce(meta ->> 'accepted_terms', '') <> 'true' then
    raise exception 'terms_required';
  end if;

  begin
    insert into public.profiles (id, full_name, usn_hash, branch, course, year, age, interests, vibes)
    values (
      new.id,
      coalesce(meta ->> 'full_name', ''),
      private.usn_hash(v_usn),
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
create or replace function public.report_user(p_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_limit int := (private.cfg('report_rate_limit_per_hour') #>> '{}')::int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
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

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
grant execute on function public.usn_available(text) to anon;

drop function if exists public.admin_import_roster(jsonb, text);
drop function if exists private.import_usn_roster(jsonb, text);
drop function if exists private.prune_expired();
drop function if exists private.preserve_sanction_on_delete();
drop function if exists private.email_hash(text);
drop function if exists private.cfg_secret(text);
drop table if exists private.usn_roster;
drop table if exists private.report_evidence;
drop table if exists private.banned_usn;
delete from private.config where key in ('usn_verification', 'report_evidence_retention_days');
