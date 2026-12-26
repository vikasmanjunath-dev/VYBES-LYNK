-- Schedules the clean-up jobs that keep the retention periods in the Privacy Policy. The migrations schedule them only
-- if pg_cron is already on when they run; run this after switching pg_cron on later. Safe to run again: a job with the
-- same name is replaced. Dashboard > SQL editor, or: psql "$DATABASE_URL" -f supabase/verify/schedule_jobs.sql
select cron.schedule('vl-stale-presence', '*/2 * * * *', 'select private.clear_stale_presence()');
select cron.schedule('vl-prune-expired',  '17 3 * * *',  'select private.prune_expired()');
select cron.schedule('vl-prune-extra',    '23 3 * * *',  'select private.prune_extra()');
select cron.schedule('vl-prune-feed',     '31 3 * * *',  'select private.prune_feed()');
select cron.schedule('vl-prune-study',    '37 3 * * *',  'select private.prune_study()');
select cron.schedule('vl-prune-media',    '41 3 * * *',  'select private.prune_media()');
select cron.schedule('vl-prune-announce', '41 3 * * *',  'select private.prune_announcements()');
select cron.schedule('vl-prune-monitor',  '47 3 * * *',  'select private.prune_monitor()');
select cron.schedule('vl-prune-feedback', '47 3 * * *',  'select private.prune_feedback()');
