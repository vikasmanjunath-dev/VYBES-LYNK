drop function if exists private.admin_can_user(uuid, uuid), private.admin_can(uuid, uuid), private.is_super_admin(uuid);
drop index if exists private.admins_campus_idx;
alter table private.admins drop column if exists campus_id;
