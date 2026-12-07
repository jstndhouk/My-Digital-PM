-- Weekly Review (SPEC §6.1): one row per week, saved as you go so a review can be
-- paused and resumed on any device.
create table public.reviews (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  week_of      date not null,            -- the Sunday the review is done on (it plans the week after)
  step         int  not null default 0,  -- where you left off
  answers      jsonb not null default '{}'::jsonb, -- reflections + checklist notes
  stats        jsonb not null default '{}'::jsonb, -- snapshot when finished (tasks done, etc.)
  completed_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);

create unique index reviews_one_per_week on public.reviews (user_id, week_of) where deleted_at is null;

create trigger reviews_updated_at before update on public.reviews
  for each row execute function public.set_updated_at();

alter table public.reviews enable row level security;
create policy "owner only" on public.reviews for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.reviews from anon;
grant select, insert, update, delete on public.reviews to authenticated;

alter publication supabase_realtime add table public.reviews;

-- Include reviews in the nightly 30-day trash purge.
create or replace function public.purge_trash()
returns void language sql security definer set search_path = '' as $$
  delete from public.tasks          where deleted_at < now() - interval '30 days';
  delete from public.shopping_items where deleted_at < now() - interval '30 days';
  delete from public.projects       where deleted_at < now() - interval '30 days';
  delete from public.people         where deleted_at < now() - interval '30 days';
  delete from public.stores         where deleted_at < now() - interval '30 days';
  delete from public.areas          where deleted_at < now() - interval '30 days';
  delete from public.reviews        where deleted_at < now() - interval '30 days';
$$;
revoke execute on function public.purge_trash() from public, anon, authenticated;
