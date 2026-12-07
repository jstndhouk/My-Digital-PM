-- Fix: push_digest used the key 'today' for both the date and the list of titles.
-- The titles now come back as 'today_titles'.

create or replace function public.push_digest(p_secret text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare out jsonb;
begin
  if not public.cron_secret_ok(p_secret) then raise exception 'forbidden' using errcode = '28000'; end if;
  with u as (
    select s.user_id,
           coalesce(s.prefs->>'timezone', 'America/New_York') as tz,
           coalesce(s.prefs->>'morning_time', '07:30') as morning_time,
           coalesce((s.prefs->>'morning_enabled')::boolean, true) as enabled,
           s.prefs->>'last_summary' as last_summary
    from public.settings s
    where exists (select 1 from public.push_subscriptions p where p.user_id = s.user_id)
  ), d as (
    select u.*, (now() at time zone u.tz)::date as today, to_char(now() at time zone u.tz, 'HH24:MI') as local_time from u
  ), open_tasks as (
    select t.*, d.today from public.tasks t join d on d.user_id = t.user_id
    where t.deleted_at is null and t.archived_at is null and t.parent_id is null and t.status <> 'done'
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id', d.user_id, 'timezone', d.tz, 'today', d.today, 'local_time', d.local_time,
    'morning_time', d.morning_time, 'enabled', d.enabled, 'last_summary', d.last_summary,
    'subscriptions', (select coalesce(jsonb_agg(jsonb_build_object('endpoint', p.endpoint, 'p256dh', p.p256dh, 'auth', p.auth)), '[]')
                      from public.push_subscriptions p where p.user_id = d.user_id),
    'overdue', (select coalesce(jsonb_agg(o.title order by o.priority = 'high' desc, o.scheduled_for), '[]') from open_tasks o
                where o.user_id = d.user_id and o.person_id is null
                  and (o.scheduled_for < d.today or o.due_date < d.today)),
    'today_titles', (select coalesce(jsonb_agg(o.title order by o.priority = 'high' desc, o.sort_order), '[]') from open_tasks o
              where o.user_id = d.user_id and o.person_id is null
                and (o.scheduled_for = d.today or o.due_date = d.today)
                and not (coalesce(o.scheduled_for, d.today) < d.today or coalesce(o.due_date, d.today) < d.today)),
    'due_today', (select count(*) from open_tasks o where o.user_id = d.user_id and o.due_date = d.today),
    'followups', (select coalesce(jsonb_agg(p.name || ': ' || o.title), '[]') from open_tasks o join public.people p on p.id = o.person_id
                  where o.user_id = d.user_id and (o.scheduled_for <= d.today or o.due_date <= d.today)),
    'inbox', (select count(*) from open_tasks o where o.user_id = d.user_id and o.status = 'inbox')
  )), '[]') into out from d;
  return out;
end $$;
