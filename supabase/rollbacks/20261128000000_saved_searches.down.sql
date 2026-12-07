drop function if exists public.saved_filter_save(text, jsonb), public.saved_filter_list(), public.saved_filter_delete(uuid);
drop table if exists public.saved_filters;
-- export_my_data() reverts to its 20261125000000 definition; drop the hook:
drop function if exists private.export_extras(uuid);
