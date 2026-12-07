drop trigger if exists zz_sync_verification on auth.users;
drop function if exists public.admin_decide_verification(uuid, boolean, text);
drop function if exists public.admin_verification_requests(text, int);
drop function if exists public.request_verification(text, text);
drop function if exists public.my_verification();
drop function if exists public.verification_status(uuid[]);
drop function if exists public.set_usn(text);
drop function if exists public.complete_profile(text, text, text, text, int, int, boolean, boolean);
drop function if exists private.sync_verification();
drop function if exists private.refresh_verification(uuid);
drop table if exists private.verification_requests;
alter table public.profiles drop column if exists verification;
-- then re-apply private.handle_new_user() from 20261122000000_google_signin.sql and public.complete_profile(...) from the same file
