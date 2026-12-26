-- Moderator "per day" figures follow the campus clock. The database runs on UTC, so activity between
-- midnight and 05:30 IST was counted on the previous day. Only these three functions change setting.
alter function public.admin_insights(int) set timezone = 'Asia/Kolkata';
alter function public.admin_client_errors(int) set timezone = 'Asia/Kolkata';
alter function public.report_client_error(text, text, text, text, text, text[]) set timezone = 'Asia/Kolkata';
