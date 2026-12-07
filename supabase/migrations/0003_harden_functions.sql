-- Fixes from Supabase's security advisor.
-- 1. Pin search_path on the updated_at trigger function.
alter function public.set_updated_at() set search_path = public;
-- 2. The new-user trigger function must only run as a trigger, never via the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
