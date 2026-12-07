-- Storage audit (scripts/ops/storage-audit.sql): passes on the real rules and catches a leaky one
\set ON_ERROR_STOP 1
reset role;
insert into storage.objects (bucket_id, name) values
  ('chat-media', 'dm/35000000-0000-4000-8000-000000000001/x/a.jpg'),
  ('board-media', '35000000-0000-4000-8000-000000000002/a.jpg'),
  ('verify-media', '35000000-0000-4000-8000-000000000003/a.jpg');
\i ../../scripts/ops/storage-audit.sql
do $$
declare bad text;
begin
  select string_agg(check_name || ' ' || detail, '; ') into bad from pg_temp.storage_audit() where result <> 'PASS';
  if bad is not null then raise exception 'storage audit: %', bad; end if;
end $$;
begin;
create policy "p35 leak" on storage.objects for select to authenticated using (true);
do $$
begin
  if (select count(*) from pg_temp.storage_audit() where result = 'FAIL' and check_name like '%stranger%') <> 3 then
    raise exception 'storage audit missed a leaky rule';
  end if;
end $$;
rollback;
delete from storage.objects where name like '%35000000-0000-4000-8000%';
\echo p35 OK
