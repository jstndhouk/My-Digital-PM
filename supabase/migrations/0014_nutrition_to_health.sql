-- Food to Apple Health (ROADMAP 5.3 / Health Shortcut). An iPhone Shortcut asks for a day's
-- calories and macros (from the meal plan, same rules as the app's dayMacros) and logs them
-- with "Log Health Sample", then marks the day as sent so a second run can't double-count.
-- Uses the existing capture key (api_keys); only ever reads meal totals and writes the
-- "sent" list in settings.

-- A day's totals. Skipped meals count as zero; a recipe's macros are per serving × servings
-- eaten; a typed-in meal uses its own rough numbers. partial = some meal is missing a number.
create or replace function public.nutrition_day(p_key text, p_date date default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := public.api_key_user(p_key);
  tz  text;
  d   date;
  r   record;
  k   text;
  v   numeric;
  tot jsonb := '{"calories":0,"protein":0,"carbs":0,"fat":0}';
  known boolean := false;
  partial boolean := false;
  sent jsonb;
begin
  if uid is null then raise exception 'invalid api key' using errcode = '28000'; end if;
  select coalesce(s.prefs->>'timezone', 'America/New_York'), coalesce(s.prefs->'health_nutrition_sent', '[]')
    into tz, sent from public.settings s where s.user_id = uid;
  tz := coalesce(tz, 'America/New_York');
  sent := coalesce(sent, '[]');
  d := coalesce(p_date, (now() at time zone tz)::date - 1);

  for r in
    select m.recipe_id, m.servings,
           m.calories as m_cal, m.protein as m_p, m.carbs as m_c, m.fat as m_f,
           x.id as rid, x.calories as r_cal, x.protein as r_p, x.carbs as r_c, x.fat as r_f
    from public.meal_slots m
    left join public.recipes x on x.id = m.recipe_id and x.deleted_at is null
    where m.user_id = uid and m.date = d and m.deleted_at is null and not m.skipped
  loop
    foreach k in array array['calories','protein','carbs','fat'] loop
      v := case
        when r.rid is not null then (case k when 'calories' then r.r_cal when 'protein' then r.r_p when 'carbs' then r.r_c else r.r_f end) * r.servings
        when r.recipe_id is not null then null -- recipe gone
        else (case k when 'calories' then r.m_cal when 'protein' then r.m_p when 'carbs' then r.m_c else r.m_f end)
      end;
      if v is null then partial := true;
      else
        tot := jsonb_set(tot, array[k], to_jsonb((tot->>k)::numeric + v));
        known := true;
      end if;
    end loop;
  end loop;

  return jsonb_build_object(
    'date', d,
    'calories', round((tot->>'calories')::numeric),
    'protein', round((tot->>'protein')::numeric),
    'carbs', round((tot->>'carbs')::numeric),
    'fat', round((tot->>'fat')::numeric),
    'known', known,
    'partial', partial,
    'sent', sent ? d::text
  );
end $$;

-- Remember that a day was logged to Health (keeps the last 60 days).
create or replace function public.nutrition_mark_sent(p_key text, p_date date)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.api_key_user(p_key);
begin
  if uid is null then raise exception 'invalid api key' using errcode = '28000'; end if;
  if p_date is null then raise exception 'date required'; end if;
  update public.api_keys set last_used_at = now()
    where key_hash = encode(extensions.digest(p_key, 'sha256'), 'hex');
  insert into public.settings (user_id) values (uid) on conflict (user_id) do nothing;
  update public.settings s set prefs = jsonb_set(s.prefs, '{health_nutrition_sent}', (
      select coalesce(jsonb_agg(q.x order by q.x desc), '[]') from (
        select distinct e.x from jsonb_array_elements_text(coalesce(s.prefs->'health_nutrition_sent', '[]') || to_jsonb(p_date::text)) as e(x)
        order by e.x desc limit 60
      ) q
    ))
  where s.user_id = uid;
end $$;

revoke execute on function public.nutrition_day(text, date) from public;
revoke execute on function public.nutrition_mark_sent(text, date) from public;
grant execute on function public.nutrition_day(text, date) to anon;
grant execute on function public.nutrition_mark_sent(text, date) to anon;
