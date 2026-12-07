-- Workouts module (SPEC §6.3): reusable templates and planned workout days, plus a
-- read-only Apple Calendar feed.
--
-- The feed URL has to carry its own secret (Apple Calendar can't sign in). It's a
-- separate, read-only "feed key" (not a capture key): only its SHA-256 hash is stored,
-- in settings.prefs.feed_key_hash, and workouts_feed() can only ever read workouts.

create table public.workout_templates (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  name       text not null,
  kind       text not null default 'other',  -- run, lift, yoga, cycle, walk, swim, sport, other
  minutes    int,
  sort_order double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- A planned workout. Name/kind/minutes are copied from the template when planned, so
-- editing a template later doesn't rewrite history.
create table public.workout_days (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  date        date not null,
  template_id uuid references public.workout_templates on delete set null,
  name        text not null,
  kind        text not null default 'other',
  minutes     int,
  start_time  text check (start_time is null or start_time ~ '^\d{2}:\d{2}$'),  -- 'HH:MM' local; null = all day
  done_at     timestamptz,
  sort_order  double precision not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);
create index workout_days_date on public.workout_days (user_id, date);

do $$
declare t text;
begin
  foreach t in array array['workout_templates', 'workout_days'] loop
    execute format('create trigger %I_updated_at before update on public.%I
                    for each row execute function public.set_updated_at()', t, t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "owner only" on public.%I for all to authenticated
                    using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

alter publication supabase_realtime add table public.workout_templates, public.workout_days;

-- Read-only calendar feed: the workouts from 30 days back to 90 days ahead, for whoever
-- owns this feed key. Returns null for an unknown key.
create or replace function public.workouts_feed(p_key text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid;
  tz  text;
begin
  if p_key is null or length(p_key) < 20 then return null; end if;
  select s.user_id, coalesce(s.prefs->>'timezone', 'America/New_York') into uid, tz
  from public.settings s
  where s.prefs->>'feed_key_hash' = encode(extensions.digest(p_key, 'sha256'), 'hex');
  if uid is null then return null; end if;
  return jsonb_build_object(
    'timezone', tz,
    'workouts', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', w.id, 'date', w.date, 'name', w.name, 'kind', w.kind, 'minutes', w.minutes,
        'start_time', w.start_time, 'done', w.done_at is not null, 'updated_at', w.updated_at
      ) order by w.date, w.start_time nulls first), '[]'::jsonb)
      from public.workout_days w
      where w.user_id = uid and w.deleted_at is null
        and w.date between (now() at time zone tz)::date - 30 and (now() at time zone tz)::date + 90
    )
  );
end $$;
revoke execute on function public.workouts_feed(text) from public;
grant execute on function public.workouts_feed(text) to anon;

create or replace function public.purge_trash()
returns void language sql security definer set search_path = '' as $$
  delete from public.tasks             where deleted_at < now() - interval '30 days';
  delete from public.shopping_items    where deleted_at < now() - interval '30 days';
  delete from public.projects          where deleted_at < now() - interval '30 days';
  delete from public.people            where deleted_at < now() - interval '30 days';
  delete from public.stores            where deleted_at < now() - interval '30 days';
  delete from public.areas             where deleted_at < now() - interval '30 days';
  delete from public.reviews           where deleted_at < now() - interval '30 days';
  delete from public.meal_slots        where deleted_at < now() - interval '30 days';
  delete from public.recipes           where deleted_at < now() - interval '30 days';
  delete from public.workout_days      where deleted_at < now() - interval '30 days';
  delete from public.workout_templates where deleted_at < now() - interval '30 days';
$$;
revoke execute on function public.purge_trash() from public, anon, authenticated;
