-- Capture API (Phase 2): lets Apple Shortcuts etc. add tasks/shopping items with an API key.
-- The key itself is never stored, only its SHA-256 hash. These functions are callable
-- without signing in, but do nothing unless the key matches an active api_keys row.

create or replace function public.api_key_user(p_key text)
returns uuid language sql stable security definer set search_path = public, extensions as $$
  select user_id from public.api_keys
  where key_hash = encode(extensions.digest(p_key, 'sha256'), 'hex') and revoked_at is null
  limit 1
$$;
revoke execute on function public.api_key_user(text) from public, anon, authenticated;

-- Names the parser needs to resolve #area, +project, @person, @store, plus the user's time zone.
create or replace function public.capture_context(p_key text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare uid uuid := public.api_key_user(p_key);
begin
  if uid is null then raise exception 'invalid api key' using errcode = '28000'; end if;
  return jsonb_build_object(
    'timezone', coalesce((select prefs->>'timezone' from public.settings where user_id = uid), 'America/New_York'),
    'areas',    coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name) order by sort_order) from public.areas where user_id = uid and deleted_at is null), '[]'),
    'projects', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name)) from public.projects where user_id = uid and deleted_at is null and status <> 'done' and archived_at is null), '[]'),
    'people',   coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name)) from public.people where user_id = uid and deleted_at is null), '[]'),
    'stores',   coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name) order by sort_order) from public.stores where user_id = uid and deleted_at is null), '[]')
  );
end $$;

-- Insert a parsed capture. p_item is the parser output (task or shopping).
create or replace function public.capture_insert(p_key text, p_item jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare
  uid uuid := public.api_key_user(p_key);
  v_person uuid;
  v_store uuid;
  v_store_name text;
  v_existing public.shopping_items;
  v_status text;
  v_name text;
begin
  if uid is null then raise exception 'invalid api key' using errcode = '28000'; end if;
  update public.api_keys set last_used_at = now()
    where key_hash = encode(extensions.digest(p_key, 'sha256'), 'hex');

  if p_item->>'kind' = 'shopping' then
    v_name := nullif(trim(p_item->>'name'), '');
    if v_name is null then raise exception 'nothing to add'; end if;
    select id, name into v_store, v_store_name from public.stores
      where user_id = uid and deleted_at is null and id = nullif(p_item->>'store_id', '')::uuid;
    if v_store is null then -- no @store given: use the first store
      select id, name into v_store, v_store_name from public.stores
        where user_id = uid and deleted_at is null order by sort_order limit 1;
    end if;
    if v_store is null then raise exception 'add a store in the app first'; end if;

    select * into v_existing from public.shopping_items
      where user_id = uid and store_id = v_store and deleted_at is null and lower(name) = lower(v_name)
      limit 1;
    if found then
      if v_existing.list = 'provisions' and not v_existing.active then
        update public.shopping_items set active = true, checked = false where id = v_existing.id;
        return v_existing.name || ' back on the ' || v_store_name || ' list';
      elsif v_existing.list = 'considering' then
        update public.shopping_items set list = 'buy', checked = false where id = v_existing.id;
        return v_existing.name || ' moved to the ' || v_store_name || ' Buy list';
      end if;
      return v_existing.name || ' is already on the ' || v_store_name || ' list';
    end if;
    insert into public.shopping_items (user_id, name, store_id, list, section, active, sort_order)
      values (uid, v_name, v_store, 'buy',
              (select section from public.shopping_items where user_id = uid and store_id = v_store and lower(name) = lower(v_name) and section is not null limit 1),
              true, extract(epoch from now()) * 1000);
    return v_name || ' added to ' || v_store_name;
  end if;

  -- Task
  v_name := nullif(trim(p_item->>'title'), '');
  if v_name is null then raise exception 'nothing to add'; end if;
  if p_item->'person' is not null and jsonb_typeof(p_item->'person') = 'object' then
    v_person := nullif(p_item->'person'->>'id', '')::uuid;
    if v_person is null then
      insert into public.people (user_id, name) values (uid, p_item->'person'->>'name') returning id into v_person;
    end if;
  end if;
  v_status := case
    when p_item->>'scheduled_for' is not null or v_person is not null then 'up_next'
    when p_item->>'area_id' is not null or p_item->>'project_id' is not null then 'backlog'
    else 'inbox' end;
  insert into public.tasks (user_id, title, area_id, project_id, scheduled_for, due_date, priority,
                           person_id, follow_up_direction, status, recurrence_rule, recurrence_mode, sort_order)
    values (uid, v_name,
            nullif(p_item->>'area_id', '')::uuid, nullif(p_item->>'project_id', '')::uuid,
            nullif(p_item->>'scheduled_for', '')::date, nullif(p_item->>'due_date', '')::date,
            coalesce(nullif(p_item->>'priority', ''), 'none'),
            v_person, case when v_person is null then null else coalesce(p_item->>'follow_up_direction', 'waiting_on') end,
            v_status,
            nullif(p_item->>'recurrence_rule', ''), nullif(p_item->>'recurrence_mode', ''),
            extract(epoch from now()) * 1000);
  return case v_status when 'inbox' then 'Added to Inbox: ' else 'Added: ' end || v_name;
end $$;

revoke execute on function public.capture_context(text) from public;
revoke execute on function public.capture_insert(text, jsonb) from public;
grant execute on function public.capture_context(text) to anon, authenticated;
grant execute on function public.capture_insert(text, jsonb) to anon, authenticated;
