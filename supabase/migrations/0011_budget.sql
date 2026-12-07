-- Budget snapshot for the dashboard: flex spending totals from Monarch.
-- Written twice a day by a scheduled Claude task (through the Supabase connection, as the
-- database owner) via budget_put(); the app can only read it. Totals only: no transactions,
-- merchants or account details.

create table public.budget_snapshot (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null, -- { month: 'YYYY-MM', flex: { budget, spent }, categories: [{ name, budget, spent }] }
  updated_at timestamptz not null default now()
);

alter table public.budget_snapshot enable row level security;
create policy "read own budget" on public.budget_snapshot for select to authenticated using (user_id = (select auth.uid()));
-- No insert/update/delete policies: the app never writes it.

-- Single-user app: the snapshot belongs to the one account.
create or replace function public.budget_put(p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid;
begin
  if jsonb_typeof(p -> 'flex') is distinct from 'object'
     or jsonb_typeof(p -> 'categories') is distinct from 'array'
     or coalesce(p ->> 'month', '') !~ '^\d{4}-\d{2}$' then
    raise exception 'budget_put: unexpected shape';
  end if;
  select id into uid from auth.users order by created_at limit 1;
  insert into public.budget_snapshot (user_id, data, updated_at) values (uid, p, now())
  on conflict (user_id) do update set data = excluded.data, updated_at = now();
end $$;
revoke execute on function public.budget_put(jsonb) from public, anon, authenticated;
