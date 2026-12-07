-- Sunday weekly-review reminder (push). Same pattern as the morning summary (0005):
-- pg_cron pings /api/review-reminder at 19:00 and 20:00 UTC on Sundays with the shared
-- secret; whichever run is 3 pm in your time zone sends, once, and only if this week's
-- review isn't finished. Toggle: settings.prefs.review_reminder_enabled (default on).

create or replace function public.review_reminder_due(p_secret text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare out jsonb;
begin
  if not public.cron_secret_ok(p_secret) then raise exception 'forbidden' using errcode = '28000'; end if;
  with u as (
    select s.user_id,
           coalesce(s.prefs->>'timezone', 'America/New_York') as tz,
           coalesce((s.prefs->>'review_reminder_enabled')::boolean, true) as enabled,
           s.prefs->>'last_review_ping' as last_ping
    from public.settings s
    where exists (select 1 from public.push_subscriptions p where p.user_id = s.user_id)
  ), d as (
    select u.*, (now() at time zone u.tz)::date as today,
           to_char(now() at time zone u.tz, 'HH24:MI') as local_time,
           extract(dow from now() at time zone u.tz)::int as dow
    from u
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id', d.user_id, 'today', d.today, 'local_time', d.local_time, 'dow', d.dow,
    'enabled', d.enabled, 'last_ping', d.last_ping,
    'review', (select jsonb_build_object('step', r.step, 'completed', r.completed_at is not null)
               from public.reviews r
               where r.user_id = d.user_id and r.week_of = d.today and r.deleted_at is null limit 1),
    'subscriptions', (select coalesce(jsonb_agg(jsonb_build_object('endpoint', p.endpoint, 'p256dh', p.p256dh, 'auth', p.auth)), '[]')
                      from public.push_subscriptions p where p.user_id = d.user_id)
  )), '[]') into out from d;
  return out;
end $$;

create or replace function public.review_reminder_mark(p_secret text, p_user uuid, p_date text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.cron_secret_ok(p_secret) then raise exception 'forbidden' using errcode = '28000'; end if;
  update public.settings set prefs = prefs || jsonb_build_object('last_review_ping', p_date) where user_id = p_user;
end $$;

revoke execute on function public.review_reminder_due(text) from public;
revoke execute on function public.review_reminder_mark(text, uuid, text) from public;
grant execute on function public.review_reminder_due(text) to anon;
grant execute on function public.review_reminder_mark(text, uuid, text) to anon;

create or replace function public.ping_review_reminder()
returns void language sql security definer set search_path = public, vault, net as $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'app_url') || '/api/review-reminder',
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000);
$$;
revoke execute on function public.ping_review_reminder() from public, anon, authenticated;

-- 19:00 and 20:00 UTC on Sundays = 3 pm Eastern in summer and winter.
select cron.schedule('review-reminder-1900utc', '0 19 * * 0', $$select public.ping_review_reminder()$$);
select cron.schedule('review-reminder-2000utc', '0 20 * * 0', $$select public.ping_review_reminder()$$);
