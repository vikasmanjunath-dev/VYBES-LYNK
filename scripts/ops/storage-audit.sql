-- T-112 storage check. Changes nothing: paste into the SQL editor after the migrations are applied.
-- Pretends to be a signed-in stranger and counts what they can read in each private bucket.
-- PASS = safe; FAIL = fix before launch; EMPTY = no file uploaded yet, so upload one and run again.
create or replace function pg_temp.storage_audit() returns table (check_name text, result text, detail text)
language plpgsql as $$
declare
  b text; total bigint; seen bigint; n bigint; pub boolean;
  stranger uuid := '00000000-0000-4000-8000-0000000000ff';
begin
  foreach b in array array['chat-media', 'board-media', 'verify-media'] loop
    select s.public into pub from storage.buckets s where s.id = b;
    check_name := b || ': bucket is private';
    result := case when pub is false then 'PASS' else 'FAIL' end;
    detail := case when pub is null then 'bucket missing' when pub then 'bucket is public' else '' end;
    return next;

    select count(*) into total from storage.objects o where o.bucket_id = b;
    perform set_config('request.jwt.claims', json_build_object('sub', stranger, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', stranger::text, true);
    perform set_config('role', 'authenticated', true);
    select count(*) into seen from storage.objects o where o.bucket_id = b;
    perform set_config('role', 'none', true);
    check_name := b || ': a stranger reads nothing';
    result := case when seen > 0 then 'FAIL' when total = 0 then 'EMPTY' else 'PASS' end;
    detail := format('%s of %s files visible', seen, total);
    return next;
  end loop;

  select count(*) into n from pg_policies p
   where p.schemaname = 'storage' and p.tablename = 'objects' and ('anon' = any (p.roles) or 'public' = any (p.roles));
  check_name := 'no storage rule applies to signed-out visitors';
  result := case when n = 0 then 'PASS' else 'FAIL' end;
  detail := format('%s rule(s)', n);
  return next;

  select c.relrowsecurity into pub from pg_class c where c.oid = 'storage.objects'::regclass;
  check_name := 'row security is on for stored files';
  result := case when pub then 'PASS' else 'FAIL' end;
  detail := '';
  return next;
end $$;

select * from pg_temp.storage_audit();
