-- Push notifications (Phase 2): device subscriptions + the 7:30 morning summary.
--
-- The schedule lives here (pg_cron is minute-precise; Vercel's free cron isn't). At 11:30 and
-- 12:30 UTC it POSTs to /api/morning with a shared secret; whichever run is 7:30 in your time
-- zone sends the summary (so daylight saving just works).
--
-- The secret itself is NOT in this file. It's stored once in Supabase Vault:
--   select vault.create_secret('<secret>', 'cron_secret');
-- and in Vercel as CRON_SECRET. The app's own address is stored the same way, so pg_cron knows where to call:
--   select vault.create_secret('https://your-app.vercel.app', 'app_url');   -- no trailing slash

create table public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  device      text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger push_subscriptions_updated_at before update on public.push_subscriptions
  for each row execute function public.set_updated_at();
alter table public.push_subscriptions enable row level security;
create policy "owner only" on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.push_subscriptions from anon;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

create extension if not exists pg_net;

-- Does this match the Vault secret?
create or replace function public.cron_secret_ok(p_secret text)
returns boolean language sql stable security definer set search_path = public, vault as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'cron_secret' and decrypted_secret = p_secret)
$$;
revoke execute on function public.cron_secret_ok(text) from public, anon, authenticated;

-- Everything the morning job needs, per user: devices + today's numbers in their own time zone.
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
    'today', (select coalesce(jsonb_agg(o.title order by o.priority = 'high' desc, o.sort_order), '[]') from open_tasks o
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

create or replace function public.push_mark_sent(p_secret text, p_user uuid, p_date text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.cron_secret_ok(p_secret) then raise exception 'forbidden' using errcode = '28000'; end if;
  update public.settings set prefs = prefs || jsonb_build_object('last_summary', p_date) where user_id = p_user;
end $$;

-- Remove a device whose subscription has expired (push service returned 404/410).
create or replace function public.push_prune(p_secret text, p_endpoint text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.cron_secret_ok(p_secret) then raise exception 'forbidden' using errcode = '28000'; end if;
  delete from public.push_subscriptions where endpoint = p_endpoint;
end $$;

revoke execute on function public.push_digest(text) from public;
revoke execute on function public.push_mark_sent(text, uuid, text) from public;
revoke execute on function public.push_prune(text, text) from public;
grant execute on function public.push_digest(text) to anon;
grant execute on function public.push_mark_sent(text, uuid, text) to anon;
grant execute on function public.push_prune(text, text) to anon;

-- The morning ping (11:30 and 12:30 UTC = 7:30 Eastern in winter and summer).
create or replace function public.ping_morning()
returns void language sql security definer set search_path = public, vault, net as $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'app_url') || '/api/morning',
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000);
$$;
revoke execute on function public.ping_morning() from public, anon, authenticated;

select cron.schedule('morning-summary-1130utc', '30 11 * * *', $$select public.ping_morning()$$);
select cron.schedule('morning-summary-1230utc', '30 12 * * *', $$select public.ping_morning()$$);
