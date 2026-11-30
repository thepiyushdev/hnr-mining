-- Run AFTER schema.sql
alter table users add column telegram_id bigint unique, add column username text, add column first_name text, add column avatar_url text;
alter table deposits add column from_address text, add column note text;
drop policy if exists i on deposits; -- deposits are created ONLY by the verify-bep20-deposit edge function

create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare r uuid; m jsonb:=new.raw_user_meta_data; begin
  select id into r from users where ref_code=m->>'ref';
  insert into users(id,email,telegram_id,username,first_name,avatar_url,referred_by)
    values(new.id,new.email,nullif(m->>'telegram_id','')::bigint,m->>'username',m->>'first_name',m->>'avatar_url',r);
  if r is not null then insert into referrals(referrer_id,referred_id) values(r,new.id); end if; return new; end $$;

create function is_eligible(uid uuid) returns bool language sql stable security definer set search_path=public as $$
  select exists(select 1 from users where id=uid and sessions_done>=30 and verified_refs>=3) or exists(select 1 from user_machines where user_id=uid) $$;

create function get_profile() returns json language plpgsql security definer set search_path=public as $$
declare u users; begin select * into u from users where id=auth.uid();
  return json_build_object('id',u.id,'telegram_id',u.telegram_id,'username',u.username,'first_name',u.first_name,'avatar_url',u.avatar_url,
   'ref_code',u.ref_code,'points',u.points,'usdt',u.usdt,'sessions_done',u.sessions_done,'verified_refs',u.verified_refs,'eligible',is_eligible(u.id),
   'machines',(select coalesce(json_agg(json_build_object('name',m.name,'boost',m.boost_pct)),'[]') from user_machines um join machines m on m.id=um.machine_id where um.user_id=u.id),
   'referrals',(select coalesce(json_agg(json_build_object('name',coalesce(x.first_name,x.username,'User'),'verified',r.verified) order by r.id desc),'[]') from referrals r join users x on x.id=r.referred_id where r.referrer_id=u.id)); end $$;

create function claim_task(tid bigint) returns void language plpgsql security definer set search_path=public as $$
declare t tasks; last timestamptz; begin
  if (select banned from users where id=auth.uid()) then raise exception 'Banned'; end if;
  select * into t from tasks where id=tid and active; if t.id is null then raise exception 'Task not found'; end if;
  select max(claimed_at) into last from user_tasks where user_id=auth.uid() and task_id=tid;
  if t.type='one-time' and last is not null then raise exception 'Already claimed'; end if;
  if t.type='daily' and last>now()-interval '24 hours' then raise exception 'Come back in 24h'; end if;
  if t.type='ad' and last>now()-interval '1 hour' then raise exception 'Ad task cooldown: 1h'; end if;
  insert into user_tasks(user_id,task_id) values(auth.uid(),tid);
  update users set points=points+t.reward where id=auth.uid(); end $$;

create function request_withdrawal(pts numeric,wallet text) returns void language plpgsql security definer set search_path=public as $$
declare u users; begin
  select * into u from users where id=auth.uid() for update;
  if u.banned then raise exception 'Banned'; end if;
  if not is_eligible(u.id) then raise exception 'Not eligible yet'; end if;
  if pts<=0 or pts>u.points then raise exception 'Invalid amount'; end if;
  if wallet !~ '^0x[a-fA-F0-9]{40}$' then raise exception 'Invalid BEP20 address'; end if;
  update users set points=points-pts where id=u.id;
  insert into withdrawals(user_id,points,wallet) values(u.id,pts,wallet); end $$;

create function service_credit(uid uuid,amt numeric) returns void language sql security definer set search_path=public as $$ update users set usdt=usdt+amt where id=uid $$;
revoke execute on function service_credit(uuid,numeric) from public,anon,authenticated;
grant execute on function service_credit(uuid,numeric) to service_role;

-- ===== ADMIN RPCs (every call re-checks the password) =====
create function admin_list(pw text,what text,q text default '') returns json language plpgsql security definer set search_path=public,extensions as $$ begin
  if not verify_admin_password(pw) then raise exception 'Unauthorized'; end if;
  return case what
  when 'stats' then json_build_object('users',(select count(*) from users),'active_miners',(select count(distinct user_id) from mining_sessions where not claimed and ends_at>now()),
     'eligible',(select count(*) from users u where is_eligible(u.id)),'pending_deposits',(select count(*) from deposits where status='pending'),
     'usdt_deposited',(select coalesce(sum(amount),0) from deposits where status='approved'))
  when 'ads' then (select row_to_json(a) from ad_settings a)
  when 'settings' then (select json_object_agg(key,value) from app_settings where key<>'admin_pw_hash')
  when 'tasks' then (select coalesce(json_agg(t order by id),'[]') from tasks t)
  when 'machines' then (select coalesce(json_agg(m order by id),'[]') from machines m)
  when 'deposits' then (select coalesce(json_agg(d),'[]') from (select d.*,u.username from deposits d join users u on u.id=d.user_id order by (d.status='pending') desc,d.id desc limit 100) d)
  when 'withdrawals' then (select coalesce(json_agg(w),'[]') from (select w.*,u.username from withdrawals w join users u on u.id=w.user_id order by (w.status='pending') desc,w.id desc limit 100) w)
  when 'users' then (select coalesce(json_agg(x),'[]') from (select id,telegram_id,username,first_name,points,usdt,banned,sessions_done,verified_refs,is_eligible(id) eligible from users
     where q='' or username ilike '%'||q||'%' or first_name ilike '%'||q||'%' or telegram_id::text=q order by created_at desc limit 50) x)
  end; end $$;
create function admin_upsert(pw text,tbl text,payload jsonb) returns void language plpgsql security definer set search_path=public,extensions as $$
declare ks text[]; sets text; cols text; begin
  if not verify_admin_password(pw) then raise exception 'Unauthorized'; end if;
  if tbl not in('tasks','machines','ad_settings') then raise exception 'Bad table'; end if;
  select array_agg(k) into ks from jsonb_object_keys(payload) k where k<>'id';
  select string_agg(format('%I=r.%I',k,k),','),string_agg(format('%I',k),',') into sets,cols from unnest(ks) k;
  if payload ? 'id' then execute format('update %I t set %s from jsonb_populate_record(null::%I,$1) r where t.id=$2',tbl,sets,tbl) using payload,(payload->>'id')::int;
  else execute format('insert into %I(%s) select %s from jsonb_populate_record(null::%I,$1)',tbl,cols,cols,tbl) using payload; end if; end $$;
create function admin_delete(pw text,tbl text,rid int) returns void language plpgsql security definer set search_path=public,extensions as $$ begin
  if not verify_admin_password(pw) then raise exception 'Unauthorized'; end if;
  if tbl not in('tasks','machines') then raise exception 'Bad table'; end if;
  execute format('delete from %I where id=$1',tbl) using rid; end $$;
create function admin_set_setting(pw text,k text,v text) returns void language plpgsql security definer set search_path=public,extensions as $$ begin
  if not verify_admin_password(pw) then raise exception 'Unauthorized'; end if;
  if k='admin_pw_hash' then raise exception 'Use change_admin_password'; end if;
  insert into app_settings values(k,v) on conflict(key) do update set value=v; end $$;
create function admin_adjust_user(pw text,uid uuid,dp numeric default 0,du numeric default 0,ban bool default null) returns void language plpgsql security definer set search_path=public,extensions as $$ begin
  if not verify_admin_password(pw) then raise exception 'Unauthorized'; end if;
  update users set points=points+dp,usdt=usdt+du,banned=coalesce(ban,banned) where id=uid; end $$;
create function admin_withdrawal(pw text,wid bigint,approve bool) returns void language plpgsql security definer set search_path=public,extensions as $$
declare w withdrawals; begin
  if not verify_admin_password(pw) then raise exception 'Unauthorized'; end if;
  select * into w from withdrawals where id=wid and status='pending' for update; if w.id is null then raise exception 'Not pending'; end if;
  update withdrawals set status=case when approve then 'paid' else 'rejected' end where id=wid;
  if not approve then update users set points=points+w.points where id=w.user_id; end if; end $$;
