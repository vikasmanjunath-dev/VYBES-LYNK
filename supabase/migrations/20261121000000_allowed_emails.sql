-- Individual e-mail exceptions to the college-domain rule. Idempotent. Down: rollbacks/20261121000000_allowed_emails.down.sql
-- private.config key 'allowed_emails' = JSON array of lower-case addresses that may sign up although their domain is not allowed.
insert into private.config (key, value) values ('allowed_emails', '[]'::jsonb) on conflict (key) do nothing;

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
  v_hash    text;
  v_tomb    private.banned_usn;
  v_roster  private.usn_roster;
begin
  -- S-08: an empty / malformed allow-list means nobody may sign up (an address in allowed_emails is the only exception)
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

insert into private.config (key, value) values ('allowed_emails', '["allowed.user@example.com"]'::jsonb)
on conflict (key) do update set value = excluded.value;
