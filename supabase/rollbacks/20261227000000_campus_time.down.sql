-- Back to the session time zone for the moderator day figures.
alter function public.admin_insights(int) reset timezone;
alter function public.admin_client_errors(int) reset timezone;
alter function public.report_client_error(text, text, text, text, text, text[]) reset timezone;
