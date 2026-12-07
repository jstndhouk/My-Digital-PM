-- Chief of Stuff v2 — default data + nightly trash purge

-- Default areas + settings row for a user.
create or replace function public.seed_user_defaults(uid uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.areas where user_id = uid) then
    insert into public.areas (user_id, name, color, sort_order) values
      (uid, 'Cleaning',           '#60a5fa', 1),
      (uid, 'Home',               '#2dd4bf', 2),
      (uid, 'Household Projects', '#a78bfa', 3),
      (uid, 'Admin',              '#fbbf24', 4),
      (uid, 'Follow-ups',         '#f472b6', 5);
  end if;
  insert into public.settings (user_id) values (uid) on conflict do nothing;
end $$;
revoke execute on function public.seed_user_defaults(uuid) from public, anon, authenticated;

-- Seed automatically when the user account is created...
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.seed_user_defaults(new.id);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ...and for any user that already exists.
select public.seed_user_defaults(id) from auth.users;

-- Empty the trash: hard-delete anything deleted more than 30 days ago, nightly at 03:00 UTC.
create extension if not exists pg_cron;

create or replace function public.purge_trash()
returns void language sql security definer set search_path = public as $$
  delete from public.tasks          where deleted_at < now() - interval '30 days';
  delete from public.shopping_items where deleted_at < now() - interval '30 days';
  delete from public.projects       where deleted_at < now() - interval '30 days';
  delete from public.people         where deleted_at < now() - interval '30 days';
  delete from public.stores         where deleted_at < now() - interval '30 days';
  delete from public.areas          where deleted_at < now() - interval '30 days';
$$;
revoke execute on function public.purge_trash() from public, anon, authenticated;

select cron.schedule('purge-trash', '0 3 * * *', $$select public.purge_trash()$$);
