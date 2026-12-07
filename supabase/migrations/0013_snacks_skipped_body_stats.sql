-- Roadmap 5.1 / 5.3 (ROADMAP.md): the plan counts as what was eaten, so it needs a Snack
-- row and a way to mark a planned meal as skipped (it stays visible but counts as zero).
-- Plus body_stats: one weigh-in per day, typed in now, synced from Apple Health later.

alter table public.meal_slots drop constraint if exists meal_slots_meal_check;
alter table public.meal_slots
  add constraint meal_slots_meal_check check (meal in ('breakfast', 'lunch', 'dinner', 'snack')),
  add column skipped boolean not null default false;

create table public.body_stats (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  date          date not null,
  weight        numeric(5,1) check (weight is null or weight between 50 and 700),        -- lb
  body_fat      numeric(4,1) check (body_fat is null or body_fat between 1 and 75),      -- %
  lean_mass     numeric(5,1) check (lean_mass is null or lean_mass between 20 and 500),  -- lb
  muscle_mass   numeric(5,1) check (muscle_mass is null or muscle_mass between 20 and 400), -- lb, typed in from the Renpho app
  source        text not null default 'manual' check (source in ('manual', 'health')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz
);
create index body_stats_date on public.body_stats (user_id, date);

create trigger body_stats_updated_at before update on public.body_stats
  for each row execute function public.set_updated_at();
alter table public.body_stats enable row level security;
create policy "owner only" on public.body_stats for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.body_stats from anon;
grant select, insert, update, delete on public.body_stats to authenticated;

alter publication supabase_realtime add table public.body_stats;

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
$$;
revoke execute on function public.purge_trash() from public, anon, authenticated;
