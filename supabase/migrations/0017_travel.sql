-- Travel module (added 2026-12-07): trips, with bookings and a packing list for each.
--   trips:      name, destination, dates, notes.
--   trip_items: one row per booking (flight, lodging, transport, activity, other) or packing item.
--               Bookings use date/time/confirmation/link; packing items only title + checked.

create table public.trips (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  name        text not null,
  destination text,
  start_date  date,
  end_date    date,
  notes       text,
  sort_order  double precision not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

create table public.trip_items (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  trip_id      uuid not null references public.trips on delete cascade,
  kind         text not null default 'packing'
                 check (kind in ('flight', 'lodging', 'transport', 'activity', 'other', 'packing')),
  title        text not null,
  date         date,
  start_time   text check (start_time is null or start_time ~ '^\d{2}:\d{2}$'),  -- 'HH:MM' local
  confirmation text,
  link         text,
  notes        text,
  checked      boolean not null default false,
  sort_order   double precision not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);
create index trip_items_trip on public.trip_items (user_id, trip_id);

do $$
declare t text;
begin
  foreach t in array array['trips', 'trip_items'] loop
    execute format('create trigger %I_updated_at before update on public.%I
                    for each row execute function public.set_updated_at()', t, t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "owner only" on public.%I for all to authenticated
                    using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

alter publication supabase_realtime add table public.trips, public.trip_items;

-- Trash purge now covers the travel tables too.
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
  delete from public.body_stats        where deleted_at < now() - interval '30 days';
  delete from public.trip_items        where deleted_at < now() - interval '30 days';
  delete from public.trips             where deleted_at < now() - interval '30 days';
$$;
revoke execute on function public.purge_trash() from public, anon, authenticated;
