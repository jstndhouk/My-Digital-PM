-- Tailoring for this copy (2026-12-07).
-- 1. Drop the original owner's Monarch budget snapshot and Apple Health food-logging pieces.
-- 2. Morning summary at 8:00 Eastern, weekly-review nudge Sundays at 8:00 Eastern.
--    pg_cron runs in UTC, so each job runs twice (12:00 and 13:00 UTC). Whichever run lands at
--    8:xx local time sends; the other is skipped by the api/ function. Daylight-saving safe.

drop function if exists public.budget_put(jsonb);
drop table if exists public.budget_snapshot;
drop function if exists public.nutrition_day(text, date);
drop function if exists public.nutrition_mark_sent(text, date);

select cron.unschedule('morning-summary-1130utc');
select cron.unschedule('morning-summary-1230utc');
select cron.unschedule('review-reminder-1900utc');
select cron.unschedule('review-reminder-2000utc');

select cron.schedule('morning-summary-1200utc', '0 12 * * *', $$select public.ping_morning()$$);
select cron.schedule('morning-summary-1300utc', '0 13 * * *', $$select public.ping_morning()$$);
select cron.schedule('review-reminder-1200utc', '0 12 * * 0', $$select public.ping_review_reminder()$$);
select cron.schedule('review-reminder-1300utc', '0 13 * * 0', $$select public.ping_review_reminder()$$);
