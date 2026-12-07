-- Indexes for two foreign-key columns that had none: deleting a profile cascades through them and would scan the whole table.
create index if not exists mutes_muted_idx on public.mutes (muted_id);
create index if not exists feed_reports_reporter_idx on public.feed_reports (reporter_id);
