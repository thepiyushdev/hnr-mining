-- 1) get_state: return NULL session when the user has never mined (was an all-null row -> UI thought "READY")
create or replace function get_state() returns json language plpgsql security definer set search_path=public as $$
declare u users; st int; h halvings; nxt halvings; mb numeric; s mining_sessions; begin
  select * into u from users where id=auth.uid(); if u.banned then raise exception 'Banned'; end if;
  st:=cur_stage(); select * into h from halvings where stage=st; select * into nxt from halvings where stage=st+1;
  select coalesce(sum(m.boost_pct),0) into mb from user_machines um join machines m on m.id=um.machine_id where um.user_id=u.id;
  select * into s from mining_sessions where user_id=u.id order by id desc limit 1;
  return json_build_object('points',u.points,'usdt',u.usdt,'stage',st,'rate',h.rate,'machine_boost',mb,
    'stage_progress',case when nxt.stage is null then 1 else least(1,(select count(*) from users)::numeric/nxt.min_users) end,
    'session',case when s.id is null then null else row_to_json(s) end,
    'eligible',(u.sessions_done>=30 and u.verified_refs>=3) or exists(select 1 from user_machines where user_id=u.id)); end $$;
-- 2) Boost tab empty? check the machines table (column is `active`):
-- select id,name,price_usdt,boost_pct,active from machines;
-- update machines set active=true;
-- If the table is empty, re-seed:
-- insert into machines(name,price_usdt,boost_pct) values('Mini Miner v1',1,25),('Turbo Rig v2',3,85),('Cyber Node v3',5,160),('Quantum Core v4',10,350),('Titan Farm v5',25,1000);
