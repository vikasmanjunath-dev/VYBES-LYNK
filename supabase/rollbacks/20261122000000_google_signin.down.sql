-- Google users already created keep a placeholder profile: delete them first (delete from auth.users where raw_app_meta_data->>'provider'='google').
drop function if exists public.complete_profile(text, text, text, text, int, int, boolean);
drop function if exists public.needs_onboarding();
-- restore the init-era restriction check (no onboarding gate)
create or replace function private.is_restricted(u uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.sanctions
     where user_id = u
       and (status = 'banned' or (status = 'suspended' and (until is null or until > now())))
  )
$$;
-- private.handle_new_user() should be re-applied from 20261121000000_allowed_emails.sql
