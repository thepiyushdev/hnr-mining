create extension if not exists pgcrypto;
create table app_settings(key text primary key, value text);
create table ad_settings(id int primary key default 1 check(id=1), ads_enabled bool default true, zone_id text, script_url text, banner_html text,
  ad_on_start bool default true, ad_on_claim bool default true, ad_on_time_boost bool default true, ad_on_coin_boost bool default true, ad_on_task bool default true, cooldown_sec int default 0);
create table users(id uuid primary key references auth.users on delete cascade, email text, ref_code text unique default substr(md5(random()::text),1,8),
  referred_by uuid references users(id), points numeric default 0, usdt numeric default 0, sessions_done int default 0, verified_refs int default 0,
  banned bool default false, created_at timestamptz default now());
create table mining_sessions(id bigserial primary key, user_id uuid references users not null, started_at timestamptz default now(), ends_at timestamptz not null,
  boost_pct int default 0, time_boosts int default 0, claimed bool default false, reward numeric);
create table referrals(id bigserial primary key, referrer_id uuid references users, referred_id uuid references users unique, verified bool default false, created_at timestamptz default now());
create table tasks(id bigserial primary key, title text, description text, reward numeric, url text, type text check(type in('one-time','daily','ad')), active bool default true);
create table user_tasks(user_id uuid references users, task_id bigint references tasks, claimed_at timestamptz default now(), primary key(user_id,task_id,claimed_at));
create table machines(id serial primary key, name text, price_usdt numeric, boost_pct numeric, active bool default true);
create table user_machines(id bigserial primary key, user_id uuid references users, machine_id int references machines, bought_at timestamptz default now());
create table deposits(id bigserial primary key, user_id uuid references users, amount numeric, tx_hash text not null unique, status text default 'pending' check(status in('pending','approved','rejected')), created_at timestamptz default now());
create table withdrawals(id bigserial primary key, user_id uuid references users, points numeric, wallet text, status text default 'pending', created_at timestamptz default now());
create table halvings(stage int primary key, min_users int, rate numeric);
insert into halvings values(0,0,512),(1,5000,256),(2,15000,128),(3,30000,64),(4,50000,32),(5,75000,16),(6,100000,8),(7,125000,4),(8,150000,2),(9,175000,1),(10,200000,0.5);
-- RLS: clients only read own rows; every balance change goes through SECURITY DEFINER RPCs
alter table app_settings enable row level security;
alter table ad_settings enable row level security; create policy r on ad_settings for select using(true);
alter table halvings enable row level security; create policy r on halvings for select using(true);
alter table users enable row level security; create policy r on users for select using(id=auth.uid());
alter table mining_sessions enable row level security; create policy r on mining_sessions for select using(user_id=auth.uid());
alter table referrals enable row level security; create policy r on referrals for select using(referrer_id=auth.uid());
alter table tasks enable row level security; create policy r on tasks for select using(active);
alter table user_tasks enable row level security; create policy r on user_tasks for select using(user_id=auth.uid());
alter table machines enable row level security; create policy r on machines for select using(active);
alter table user_machines enable row level security; create policy r on user_machines for select using(user_id=auth.uid());
alter table deposits enable row level security; create policy r on deposits for select using(user_id=auth.uid());
create policy i on deposits for insert with check(user_id=auth.uid() and status='pending');
alter table withdrawals enable row level security; create policy r on withdrawals for select using(user_id=auth.uid());
create function handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare r uuid; begin
  select id into r from users where ref_code=new.raw_user_meta_data->>'ref';
  insert into users(id,email,referred_by) values(new.id,new.email,r);
  if r is not null then insert into referrals(referrer_id,referred_id) values(r,new.id); end if; return new; end $$;
create trigger on_signup after insert on auth.users for each row execute function handle_new_user();
create function cur_stage() returns int language sql stable security definer set search_path=public as $$
  select case when (select value from app_settings where key='halving_mode')='manual'
    then (select value::int from app_settings where key='halving_stage')
    else (select max(stage) from halvings where min_users<=(select count(*) from users)) end $$;
create function get_state() returns json language plpgsql security definer set search_path=public as $$
declare u users; st int; h halvings; nxt halvings; mb numeric; s mining_sessions; begin
  select * into u from users where id=auth.uid(); if u.banned then raise exception 'Banned'; end if;
  st:=cur_stage(); select * into h from halvings where stage=st; select * into nxt from halvings where stage=st+1;
  select coalesce(sum(m.boost_pct),0) into mb from user_machines um join machines m on m.id=um.machine_id where um.user_id=u.id;
  select * into s from mining_sessions where user_id=u.id order by id desc limit 1;
  return json_build_object('points',u.points,'usdt',u.usdt,'stage',st,'rate',h.rate,'machine_boost',mb,
    'stage_progress',case when nxt.stage is null then 1 else least(1,(select count(*) from users)::numeric/nxt.min_users) end,
    'session',row_to_json(s),'eligible',(u.sessions_done>=30 and u.verified_refs>=3) or exists(select 1 from user_machines where user_id=u.id)); end $$;
create function start_mining() returns void language plpgsql security definer set search_path=public as $$ begin
  if (select banned from users where id=auth.uid()) then raise exception 'Banned'; end if;
  if exists(select 1 from mining_sessions where user_id=auth.uid() and not claimed) then raise exception 'Session already active'; end if;
  insert into mining_sessions(user_id,ends_at) values(auth.uid(),now()+interval '10800 seconds'); end $$;
create function time_boost() returns void language plpgsql security definer set search_path=public as $$ begin
  update mining_sessions set ends_at=ends_at-interval '30 minutes', time_boosts=time_boosts+1
  where user_id=auth.uid() and not claimed and ends_at>now() and time_boosts<2;
  if not found then raise exception 'Boost unavailable'; end if; end $$;
create function coin_boost() returns void language plpgsql security definer set search_path=public as $$ begin
  update mining_sessions set boost_pct=25 where user_id=auth.uid() and not claimed and ends_at>now() and boost_pct=0;
  if not found then raise exception 'Boost unavailable'; end if; end $$;
create function claim_mining() returns void language plpgsql security definer set search_path=public as $$
declare s mining_sessions; u users; r numeric; mb numeric; rw numeric; begin
  select * into s from mining_sessions where user_id=auth.uid() and not claimed order by id desc limit 1 for update;
  if s.id is null or s.ends_at>now() then raise exception 'Not ready'; end if;
  select * into u from users where id=auth.uid();
  select rate into r from halvings where stage=cur_stage();
  select coalesce(sum(m.boost_pct),0) into mb from user_machines um join machines m on m.id=um.machine_id where um.user_id=u.id;
  rw:=r*(1+mb/100)*(1+s.boost_pct/100.0)*3;
  update mining_sessions set claimed=true, reward=rw where id=s.id;
  update users set points=points+rw, sessions_done=sessions_done+1 where id=u.id;
  if u.referred_by is not null then
    if u.sessions_done=0 then
      update referrals set verified=true where referred_id=u.id;
      update users set verified_refs=verified_refs+1, points=points+500 where id=u.referred_by; end if;
    update users set points=points+rw*0.10 where id=u.referred_by; end if; end $$;
create function buy_machine(mid int) returns void language plpgsql security definer set search_path=public as $$
declare m machines; begin
  select * into m from machines where id=mid and active; if m.id is null then raise exception 'Not found'; end if;
  update users set usdt=usdt-m.price_usdt where id=auth.uid() and usdt>=m.price_usdt and not banned;
  if not found then raise exception 'Insufficient USDT'; end if;
  insert into user_machines(user_id,machine_id) values(auth.uid(),mid); end $$;
create function get_deposit_address() returns text language sql security definer set search_path=public as $$ select value from app_settings where key='deposit_address' $$;
create function verify_admin_password(pw text) returns bool language sql security definer set search_path=public,extensions as $$
  select exists(select 1 from app_settings where key='admin_pw_hash' and value=crypt(pw,value)) $$;
create function change_admin_password(old_pw text,new_pw text) returns void language plpgsql security definer set search_path=public,extensions as $$ begin
  if not verify_admin_password(old_pw) then raise exception 'Wrong password'; end if;
  update app_settings set value=crypt(new_pw,gen_salt('bf')) where key='admin_pw_hash'; end $$;
create function admin_approve_deposit(pw text,did bigint,approve bool) returns void language plpgsql security definer set search_path=public,extensions as $$
declare d deposits; begin
  if not verify_admin_password(pw) then raise exception 'Unauthorized'; end if;
  select * into d from deposits where id=did and status='pending' for update; if d.id is null then raise exception 'Not pending'; end if;
  update deposits set status=case when approve then 'approved' else 'rejected' end where id=did;
  if approve then update users set usdt=usdt+d.amount where id=d.user_id; end if; end $$;
insert into ad_settings(id) values(1);
insert into machines(name,price_usdt,boost_pct) values('Mini Miner v1',1,25),('Turbo Rig v2',3,85),('Cyber Node v3',5,160),('Quantum Core v4',10,350),('Titan Farm v5',25,1000);
insert into app_settings values('halving_mode','auto'),('halving_stage','0'),('deposit_address','0xYOUR_BEP20_ADDRESS'),('admin_pw_hash',crypt('CHANGE_ME_NOW',gen_salt('bf')));
