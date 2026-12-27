-- Restores the previous bodies (20261216000000).
create or replace function public.admin_appeals(p_status text default 'pending', p_limit int default 50)
returns table (id uuid, user_id uuid, user_name text, message text, status text, created_at timestamptz,
               sanction text, sanction_note text, decision_note text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
    select a.id, a.user_id, coalesce(p.full_name, 'Former student'), a.message, a.status, a.created_at,
           s.status, s.note, a.decision_note
      from private.appeals a
      left join public.profiles p on p.id = a.user_id
      left join private.sanctions s on s.user_id = a.user_id
     where (p_status = 'all' or a.status = p_status) and private.admin_can_user(auth.uid(), a.user_id)
     order by a.created_at asc
     limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;

create or replace function public.admin_verification_requests(p_status text default 'pending', p_limit int default 50)
returns table (id uuid, user_id uuid, full_name text, branch text, year smallint, method text, note text, status text,
               created_at timestamptz, decided_at timestamptz, decision_note text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
  select q.id, q.user_id, p.full_name, p.branch, p.year, q.method, q.note, q.status, q.created_at, q.decided_at, q.decision_note
    from private.verification_requests q join public.profiles p on p.id = q.user_id
   where q.status <> 'cancelled' and (p_status is null or p_status = 'all' or q.status = p_status)
     and private.admin_can_user(auth.uid(), q.user_id)
   order by q.created_at asc
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;
