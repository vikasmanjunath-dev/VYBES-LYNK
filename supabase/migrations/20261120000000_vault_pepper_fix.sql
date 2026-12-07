-- Fix: private.move_pepper_to_vault() looked for vault.create_secret(text,text,text) which does not exist on current
-- Supabase (the signature has a 4th uuid argument), so it always answered 'vault_unavailable'. Idempotent.
create or replace function private.move_pepper_to_vault()
returns text language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  if to_regclass('vault.secrets') is null or to_regprocedure('vault.create_secret(text,text,text,uuid)') is null then return 'vault_unavailable'; end if;
  select c.value #>> '{}' into v from private.config c where c.key = 'usn_pepper';
  if v is null then return 'already_moved'; end if;
  execute 'select vault.create_secret($1, $2, $3)' using v, 'vl_usn_pepper', 'USN hash pepper (VYBES LYNK)';
  delete from private.config where key = 'usn_pepper';
  return 'moved';
end $$;
revoke execute on function private.move_pepper_to_vault() from public, anon, authenticated;
