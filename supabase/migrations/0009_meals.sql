-- Meals module (SPEC §6.2): a recipe library and a weekly plan.
-- Ingredients live inside the recipe (jsonb); which store/aisle an ingredient comes from
-- is learned from shopping_items when a shopping list is generated, so no extra table.

create table public.recipes (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  name         text not null,
  tags         text[] not null default '{}',
  servings     int,
  -- [{ "text": "2 lb chicken thighs", "name": "chicken thighs", "qty": 2, "unit": "lb" }]
  ingredients  jsonb not null default '[]'::jsonb,
  steps        text,
  prep_minutes int,
  cook_minutes int,
  -- rough, per serving
  calories     int,
  protein      int,
  carbs        int,
  fat          int,
  prep_ahead   boolean not null default false,  -- part of Sunday batch prep
  source_url   text,
  notes        text,
  sort_order   double precision not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);

create table public.meal_slots (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  date       date not null,
  meal       text not null check (meal in ('breakfast', 'lunch', 'dinner')),
  recipe_id  uuid references public.recipes on delete cascade,
  title      text,              -- for slots without a recipe: "Leftovers", "Eating out"
  servings   numeric not null default 1,  -- servings you eat (for macros)
  sort_order double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (recipe_id is not null or title is not null)
);
create index meal_slots_date on public.meal_slots (user_id, date);

do $$
declare t text;
begin
  foreach t in array array['recipes', 'meal_slots'] loop
    execute format('create trigger %I_updated_at before update on public.%I
                    for each row execute function public.set_updated_at()', t, t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "owner only" on public.%I for all to authenticated
                    using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

alter publication supabase_realtime add table public.recipes, public.meal_slots;

create or replace function public.purge_trash()
returns void language sql security definer set search_path = '' as $$
  delete from public.tasks          where deleted_at < now() - interval '30 days';
  delete from public.shopping_items where deleted_at < now() - interval '30 days';
  delete from public.projects       where deleted_at < now() - interval '30 days';
  delete from public.people         where deleted_at < now() - interval '30 days';
  delete from public.stores         where deleted_at < now() - interval '30 days';
  delete from public.areas          where deleted_at < now() - interval '30 days';
  delete from public.reviews        where deleted_at < now() - interval '30 days';
  delete from public.meal_slots     where deleted_at < now() - interval '30 days';
  delete from public.recipes        where deleted_at < now() - interval '30 days';
$$;
revoke execute on function public.purge_trash() from public, anon, authenticated;
