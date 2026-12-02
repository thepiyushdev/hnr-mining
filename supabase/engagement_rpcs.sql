-- HanuraCoin engagement RPCs: Daily Ad Chest + Daily Lucky Spin.
-- Idempotent (safe to re-run). Run once in the Supabase SQL editor.
-- Limits are enforced server-side on the UTC day (same reset as the daily check-in).

create table if not exists daily_ad_chest(
  user_id uuid not null references users(id) on delete cascade,
  day date not null default ((now() at time zone 'utc')::date),
  ads int not null default 0,
  opened bool not null default false,
  last_at timestamptz,
  primary key(user_id,day));
create table if not exists daily_spins(
  user_id uuid not null references users(id) on delete cascade,
  day date not null default ((now() at time zone 'utc')::date),
  spins int not null default 0,
  last_at timestamptz,
  primary key(user_id,day));
alter table daily_ad_chest enable row level security;   -- no policies: clients cannot touch these tables directly
alter table daily_spins enable row level security;

-- ===== Daily Ad Chest: 5 ads/day (15s apart) -> open once for +200 HNR =====
create or replace function get_ad_chest() returns json language plpgsql security definer set search_path=public as $$
declare r daily_ad_chest%rowtype;
begin
  select * into r from daily_ad_chest where user_id=auth.uid() and day=(now() at time zone 'utc')::date;
  return json_build_object('ads',coalesce(r.ads,0),'goal',5,'opened',coalesce(r.opened,false),'reward',200);
end $$;

create or replace function ad_chest_progress() returns json language plpgsql security definer set search_path=public as $$
declare u users%rowtype; r daily_ad_chest%rowtype; d date:=(now() at time zone 'utc')::date; n int;
begin
  select * into u from users where id=auth.uid();
  if u.id is null or u.banned then raise exception 'Not allowed'; end if;
  insert into daily_ad_chest(user_id,day) values(u.id,d) on conflict do nothing;
  select * into r from daily_ad_chest where user_id=u.id and day=d for update;
  if r.opened or r.ads>=5 then raise exception 'Chest is full - open it'; end if;
  if r.last_at is not null and now()-r.last_at<interval '15 seconds' then raise exception 'Please wait a few seconds between ads'; end if;
  update daily_ad_chest set ads=ads+1,last_at=now() where user_id=u.id and day=d returning ads into n;
  return json_build_object('ads',n,'goal',5);
end $$;

create or replace function open_ad_chest() returns json language plpgsql security definer set search_path=public as $$
declare u users%rowtype; r daily_ad_chest%rowtype; d date:=(now() at time zone 'utc')::date; bonus constant numeric:=200;
begin
  select * into u from users where id=auth.uid();
  if u.id is null or u.banned then raise exception 'Not allowed'; end if;
  select * into r from daily_ad_chest where user_id=u.id and day=d for update;
  if r.user_id is null or r.ads<5 then raise exception 'Watch 5 ads first'; end if;
  if r.opened then raise exception 'Already opened today'; end if;
  update daily_ad_chest set opened=true where user_id=u.id and day=d;
  update users set points=points+bonus where id=u.id;
  return json_build_object('reward',bonus);
end $$;

-- ===== Daily Lucky Spin: 3 spins/day (8s apart), prize rolled on the server =====
-- Wheel order must match PRIZES in src/components/LuckySpin.jsx. Weights sum to 100 (average win ~89 HNR).
create or replace function get_spin_status() returns json language plpgsql security definer set search_path=public as $$
declare r daily_spins%rowtype;
begin
  select * into r from daily_spins where user_id=auth.uid() and day=(now() at time zone 'utc')::date;
  return json_build_object('used',coalesce(r.spins,0),'max',3);
end $$;

create or replace function spin_wheel() returns json language plpgsql security definer set search_path=public as $$
declare u users%rowtype; r daily_spins%rowtype; d date:=(now() at time zone 'utc')::date;
  prizes int[]:=array[25,50,75,100,150,200,300,500]; w int[]:=array[28,24,16,12,8,6,4,2];
  roll numeric:=random()*100; acc int:=0; idx int:=1; n int; i int;
begin
  select * into u from users where id=auth.uid();
  if u.id is null or u.banned then raise exception 'Not allowed'; end if;
  insert into daily_spins(user_id,day) values(u.id,d) on conflict do nothing;
  select * into r from daily_spins where user_id=u.id and day=d for update;
  if r.spins>=3 then raise exception 'No spins left today'; end if;
  if r.last_at is not null and now()-r.last_at<interval '8 seconds' then raise exception 'Please wait a moment'; end if;
  for i in 1..8 loop acc:=acc+w[i]; if roll<acc then idx:=i; exit; end if; end loop;
  update daily_spins set spins=spins+1,last_at=now() where user_id=u.id and day=d returning spins into n;
  update users set points=points+prizes[idx] where id=u.id;
  return json_build_object('prize',prizes[idx],'idx',idx-1,'used',n,'max',3);
end $$;

-- only signed-in users may call these
revoke execute on function get_ad_chest(),ad_chest_progress(),open_ad_chest(),get_spin_status(),spin_wheel() from public,anon;
grant execute on function get_ad_chest(),ad_chest_progress(),open_ad_chest(),get_spin_status(),spin_wheel() to authenticated;
