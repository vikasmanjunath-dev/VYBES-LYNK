-- Per-campus admin scope, part A (docs/design/ADMIN_SCOPE_PLAN.md). admins.campus_id null = super admin, so existing moderators are unchanged.
-- No "on delete set null": deleting a campus must never turn its moderator into a super admin.
-- Grant a campus moderator: insert into private.admins (user_id, campus_id) select '<uuid>', id from public.campuses where slug = '<slug>';
-- Down: rollbacks/20261215000000_admin_scope.down.sql
alter table private.admins add column if not exists campus_id uuid references public.campuses (id);
create index if not exists admins_campus_idx on private.admins (campus_id);

create or replace function private.is_super_admin(u uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.admins a where a.user_id = u and a.campus_id is null)
$$;
create or replace function private.admin_can(me uuid, p_campus uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.admins a where a.user_id = me and (a.campus_id is null or a.campus_id = p_campus))
$$;
create or replace function private.admin_can_user(me uuid, target uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.admins a where a.user_id = me
    and (a.campus_id is null or a.campus_id = (select p.campus_id from public.profiles p where p.id = target)))
$$;
revoke all on function private.is_super_admin(uuid), private.admin_can(uuid, uuid), private.admin_can_user(uuid, uuid) from public, anon, authenticated;
