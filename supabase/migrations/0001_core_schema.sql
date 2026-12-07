-- Chief of Stuff v2 — core schema (SPEC.md §4)
-- Every row belongs to the signed-in user (user_id) and row-level security
-- only lets that user see or change their own rows.

create extension if not exists pgcrypto;

-- Keeps updated_at current on every change (the client uses it to resolve conflicts).
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ───────────────────────── areas ─────────────────────────
create table public.areas (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  name        text not null,
  color       text not null default '#2dd4bf',
  sort_order  double precision not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

-- ───────────────────────── people ─────────────────────────
create table public.people (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  name        text not null,
  notes       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

-- ───────────────────────── projects ─────────────────────────
create table public.projects (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  name        text not null,
  area_id     uuid references public.areas on delete set null,
  status      text not null default 'active' check (status in ('active','someday','done')),
  notes       text,
  sort_order  double precision not null default 0,
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

-- ───────────────────────── stores ─────────────────────────
create table public.stores (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  name        text not null,
  sections    text[] not null default '{}',   -- aisle order
  sort_order  double precision not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

-- ───────────────────────── tasks ─────────────────────────
create table public.tasks (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null default auth.uid() references auth.users on delete cascade,
  title                text not null,
  notes                text,
  area_id              uuid references public.areas on delete set null,
  project_id           uuid references public.projects on delete set null,
  parent_id            uuid references public.tasks on delete cascade,
  status               text not null default 'inbox'
                         check (status in ('inbox','backlog','up_next','in_progress','done')),
  priority             text not null default 'none' check (priority in ('none','low','med','high')),
  blocked              boolean not null default false,
  blocked_reason       text,
  scheduled_for        date,            -- the day I plan to do it
  due_date             date,            -- the deadline
  recurrence_rule      text,            -- Phase 2
  recurrence_mode      text check (recurrence_mode in ('fixed','after_completion')),
  person_id            uuid references public.people on delete set null,
  follow_up_direction  text check (follow_up_direction in ('i_owe','waiting_on')),
  type                 text not null default 'task' check (type in ('task','shopping_trip')),
  store_id             uuid references public.stores on delete set null,
  completed_at         timestamptz,
  archived_at          timestamptz,
  sort_order           double precision not null default 0,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  deleted_at           timestamptz
);
create index tasks_user_idx      on public.tasks (user_id);
create index tasks_parent_idx    on public.tasks (parent_id);
create index tasks_scheduled_idx on public.tasks (user_id, scheduled_for);

-- ───────────────────────── shopping_items ─────────────────────────
create table public.shopping_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  name        text not null,
  store_id    uuid references public.stores on delete cascade,
  section     text,
  list        text not null default 'buy' check (list in ('provisions','buy','considering')),
  active      boolean not null default true,  -- inactive provisions live in the store's Library
  checked     boolean not null default false, -- ticked off in Store mode
  checked_at  timestamptz,
  quantity    text,
  notes       text,
  sort_order  double precision not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);
create index shopping_items_store_idx on public.shopping_items (user_id, store_id);

-- ───────────────────────── api_keys ─────────────────────────
-- For Apple Shortcuts etc. (Phase 2). Only a hash of the key is stored.
create table public.api_keys (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  name         text not null,
  key_hash     text not null unique,
  last_used_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  revoked_at   timestamptz
);

-- ───────────────────────── settings ─────────────────────────
-- One row per user; free-form preferences.
create table public.settings (
  user_id     uuid primary key default auth.uid() references auth.users on delete cascade,
  prefs       jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

-- ───────────────────────── triggers, security, realtime ─────────────────────────
do $$
declare t text;
begin
  foreach t in array array['areas','people','projects','stores','tasks','shopping_items','api_keys','settings'] loop
    execute format('create trigger %I_updated_at before update on public.%I
                    for each row execute function public.set_updated_at()', t, t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "owner only" on public.%I for all to authenticated
                    using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Live sync between devices
alter publication supabase_realtime add table
  public.areas, public.people, public.projects, public.stores,
  public.tasks, public.shopping_items, public.settings;
