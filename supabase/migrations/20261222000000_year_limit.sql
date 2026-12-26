-- The app offers study years 1 to 5; the database still accepted 6 (F-04).
-- A trigger, not a new check constraint, so that any existing year-6 row stays editable and the migration cannot fail on live data.
create or replace function private.year_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.year > 5 and (tg_op = 'INSERT' or new.year is distinct from old.year) then raise exception 'invalid_request'; end if;
  return new;
end $$;
revoke all on function private.year_limit() from public, anon, authenticated;

drop trigger if exists year_limit on public.profiles;
create trigger year_limit before insert or update of year on public.profiles for each row execute function private.year_limit();
