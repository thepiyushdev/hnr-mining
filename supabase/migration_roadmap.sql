-- Additive. Run once in the Supabase SQL editor.
alter table users add column if not exists last_notified_at timestamptz;

create or replace function get_public_stats() returns json language sql stable security definer set search_path=public as $$
  select json_build_object(
    'total_users',(select count(*) from users),
    'verified_miners',(select count(*) from users where sessions_done>=1),
    'active_miners',(select count(distinct user_id) from mining_sessions where not claimed and ends_at>now())) $$;
grant execute on function get_public_stats() to anon,authenticated;
