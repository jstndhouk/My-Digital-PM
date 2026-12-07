-- Justin's starter data and review time (2026-12-07).
-- 1. Starter areas: Health, Fitness, Meals, Travel, Home, Admin; plus Kroger as the first store,
--    with its sections in a typical aisle order (edit them any time in Shopping).
-- 2. Weekly-review nudge on Sundays at 12 noon Eastern: pg_cron pings at 16:00 and 17:00 UTC;
--    api/review-reminder.ts sends from the run that lands at 12:xx local time.

create or replace function public.seed_user_defaults(uid uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.areas where user_id = uid) then
    insert into public.areas (user_id, name, color, sort_order) values
      (uid, 'Health',  '#f472b6', 1),
      (uid, 'Fitness', '#60a5fa', 2),
      (uid, 'Meals',   '#fbbf24', 3),
      (uid, 'Travel',  '#a78bfa', 4),
      (uid, 'Home',    '#2dd4bf', 5),
      (uid, 'Admin',   '#94a3b8', 6);
  end if;
  if not exists (select 1 from public.stores where user_id = uid) then
    insert into public.stores (user_id, name, sections, sort_order) values
      (uid, 'Kroger', array['Produce', 'Bakery', 'Deli', 'Meat & Seafood', 'Dairy & Eggs', 'Frozen',
                            'Pantry', 'Snacks', 'Beverages', 'Household', 'Health & Beauty'], 1);
  end if;
  insert into public.settings (user_id) values (uid) on conflict do nothing;
end $$;
revoke execute on function public.seed_user_defaults(uuid) from public, anon, authenticated;

select cron.unschedule('review-reminder-1200utc');
select cron.unschedule('review-reminder-1300utc');
select cron.schedule('review-reminder-1600utc', '0 16 * * 0', $$select public.ping_review_reminder()$$);
select cron.schedule('review-reminder-1700utc', '0 17 * * 0', $$select public.ping_review_reminder()$$);
