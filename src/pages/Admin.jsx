import AdminCreatorTab from '../components/AdminCreatorTab.jsx';
import {useEffect,useState,useCallback} from 'react';
import {Users,Pickaxe,BadgeCheck,Clock,Wallet,Lock,Plus,Trash2,Save,Search,Send,X,Megaphone} from 'lucide-react';
import {sb} from '../lib/supabase';
import OfferPayoutsAdmin from '../components/OfferPayoutsAdmin.jsx';
import SupportAdmin from '../components/SupportAdmin.jsx';
import {Ico,Pill,Mark,stat,f,toast,Toaster,ask,Prompt} from '../components/ui.jsx';

const TABS=['Overview','Settings','Tasks','Creator Tasks','Ads','Machines','Deposits','Withdrawals','Offer Payouts','Support','Users'];
const KPI={users:[Users,'indigo'],active_miners:[Pickaxe,'emerald'],eligible:[BadgeCheck,'emerald'],pending_deposits:[Clock,'amber'],usdt_deposited:[Wallet,'violet']};

const DM_PRESETS=[
  {
    id:'start',
    label:'1. Start Mining',
    btn:'⛏️ Start Mining Now',
    build:(u)=>`Hey ${u.first_name||u.username||'Miner'}, your HanuraCoin ($HNR) miner is waiting!\n\nWe noticed you joined but haven't started mining yet. The $HNR Airdrop is confirmed (Q1 2027 target) — this is NOT a waste of time.\n\nWe are in Stage 0 right now (highest free mining speed before halving):\n• Tap Start once every 3 hours (100% free)\n• Claim your 7-Day Check-in bonus\n• Invite friends for +500 HNR + 10% lifetime commission\n\nTap below to start your first session now!`
  },
  {
    id:'refer',
    label:'2. Refer Friends',
    btn:'👥 Invite Friends & Earn',
    build:(u)=>`Great progress ${u.first_name||u.username||'Miner'} — ${f(u.points)} HNR mined!\n\nKeep your 3-hour mining sessions active and multiply your airdrop allocation by inviting friends:\n\n• +500 HNR instant bonus per verified friend\n• 10% Lifetime Commission from everything they mine\n\nJust 10 active friends = +5,000 HNR bonus plus daily passive HNR. Open the Refer tab and share your link today!`
  },
  {
    id:'boost',
    label:'3. $0.50 Boost Offer',
    btn:'⚡ Unlock Permanent Boost',
    build:(u)=>`You have $${f(u.usdt)} USDT in your HNR Wallet!\n\nHey ${u.first_name||u.username||'Miner'}, the Permanent Mining Boost Starter Pack is only $1.00 — you are already halfway there.\n\nTop up the remaining balance anytime to unlock permanent extra mining speed on every 3-hour session and climb the leaderboard faster!`
  },
  {
    id:'claim',
    label:'4. Claim & Streak',
    btn:'🎁 Open HNR Miner',
    build:(u)=>`Don't miss your free HNR rewards today, ${u.first_name||u.username||'Miner'}!\n\n• Claim your 3-hour mining session & restart\n• Grab your 7-Day Check-in bonus (up to 1,700 HNR/week)\n• Complete quick daily tasks for instant HNR\n\nEvery early Stage 0 point counts toward your Q1 2027 airdrop.`
  },
  {
    id:'vip',
    label:'5. VIP / Top 10 Push',
    btn:'🏆 Climb Leaderboard',
    build:(u)=>`Hey ${u.first_name||u.username||'Miner'}, you are an Early Stage 0 Miner!\n\nYour stats: ${f(u.points)} HNR | ${u.verified_refs||0} verified referrals.\n\nTop miners and referrers secure the largest share of the 500,000 HNR reward pool. Stay active every 3 hours and share your invite link to lock in your rank!`
  }
];

const Sw=({v,on})=><button type="button" onClick={()=>on(!v)} className={`w-10 h-6 rounded-full p-0.5 transition ${v?'bg-emerald-500':'bg-slate-300'}`}><span className={`block w-5 h-5 rounded-full bg-white shadow-sm transition ${v?'translate-x-4':''}`}/></button>;

function DmModal({user,pw,onClose}){
  const defaultIdx=Number(user.sessions_done||0)===0&&Number(user.points||0)===0?0:1;
  const [sel,setSel]=useState(DM_PRESETS[defaultIdx].id);
  const [text,setText]=useState(DM_PRESETS[defaultIdx].build(user));
  const [btnText,setBtnText]=useState(DM_PRESETS[defaultIdx].btn);
  const [sending,setSending]=useState(false);

  const pick=(p)=>{setSel(p.id);setText(p.build(user));setBtnText(p.btn)};

  const send=async()=>{
    if(!text.trim()||sending)return;
    setSending(true);
    try{
      const r=await fetch('/api/admin-dm',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({pw,telegram_id:user.telegram_id,text,btnText})
      });
      const data=await r.json().catch(()=>({}));
      if(!r.ok||!data.ok){
        toast('error','Failed to send',data.error||'User may have blocked the bot');
      }else{
        toast('success','Message sent!',`Delivered to @${user.username||user.first_name||user.telegram_id}`);
        onClose();
      }
    }catch(e){
      toast('error','Network error',e.message);
    }finally{
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm p-4 flex items-center justify-center" onClick={onClose}>
      <div className="card w-full max-w-md max-h-[90vh] overflow-y-auto p-4 space-y-3.5 shadow-pop" onClick={e=>e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="lbl">Direct Bot Message</p>
            <p className="font-bold text-sm text-ink mt-0.5">@{user.username||user.first_name} <span className="num text-xs font-normal text-slate-400">({user.telegram_id})</span></p>
            <p className="num text-[11px] text-slate-500 mt-0.5">{f(user.points)} pts · ${f(user.usdt)} · {user.sessions_done} sessions · {user.verified_refs} refs</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-slate-100 text-slate-500 grid place-items-center shrink-0"><X size={15}/></button>
        </div>

        <div className="space-y-1.5">
          <p className="lbl">Select Message Template (5 Presets)</p>
          <div className="flex flex-wrap gap-1.5">
            {DM_PRESETS.map(p=>(
              <button key={p.id} type="button" onClick={()=>pick(p)} className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition ${sel===p.id?'bg-emerald-600 text-white border-emerald-600':'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'}`}>
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="lbl">Message Preview (Editable)</p>
          <textarea rows={7} className="input text-xs leading-relaxed resize-none" value={text} onChange={e=>setText(e.target.value)}/>
        </div>

        <div className="space-y-1">
          <p className="lbl">Button Label</p>
          <input className="input text-xs" value={btnText} onChange={e=>setBtnText(e.target.value)} placeholder="Open HNR Miner"/>
        </div>

        <div className="flex gap-2 pt-1">
          <button type="button" onClick={onClose} className="btn-soft flex-1">Cancel</button>
          <button type="button" disabled={sending||!text.trim()} onClick={send} className="btn-primary flex-1">
            <Send size={13}/>{sending?'Sending…':'Send Msg'}
          </button>
        </div>
      </div>
    </div>
  );
}


const BCAST_PRESETS=[
  {
    id:'sprint',
    label:'1. 48h Referral Sprint',
    btn:'👥 Invite Friends & Win USDT',
    text:`🔥 48-Hour Referral Sprint is LIVE!

Hey {name}, want extra USDT in your HNR Wallet? Top 3 referrers over the next 48 hours win instant USDT Boost Credit:

🥇 1st Place: $2.00 USDT
🥈 2nd Place: $1.00 USDT
🥉 3rd Place: $0.50 USDT
(Minimum 5 verified referrals to qualify)

Plus, every verified friend still gives you +500 HNR instant + 10% Lifetime Commission! Open your Refer tab, copy your link, and start sharing now.`
  },
  {
    id:'mine',
    label:'2. Mine & Spin Reminder',
    btn:'⛏️ Open HNR Miner',
    text:`Hey {name}, your HanuraCoin ($HNR) rewards are waiting!

• Start or claim your free 3-hour mining session
• Use your 3 Daily Lucky Spins (win up to 500 HNR)
• Open your Daily Ad Chest (+200 HNR)

Every Stage 0 point counts toward your Q1 2027 airdrop!`
  }
];

function BroadcastModal({users,pw,onClose}){
  const fallback=(users||[]).filter(u=>u.telegram_id&&!u.banned);
  const [targets,setTargets]=useState(fallback);
  const [loadingList,setLoadingList]=useState(true);
  const [sel,setSel]=useState(BCAST_PRESETS[0].id);
  const [text,setText]=useState(BCAST_PRESETS[0].text);
  const [btnText,setBtnText]=useState(BCAST_PRESETS[0].btn);
  const [running,setRunning]=useState(false),[done,setDone]=useState(0),[okCnt,setOkCnt]=useState(0),[failCnt,setFailCnt]=useState(0),[lastErr,setLastErr]=useState('');
  const stopRef=useState({stop:false})[0];

  useEffect(()=>{
    let live=true;
    fetch('/api/admin-dm',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({pw,action:'list_users'})
    })
      .then(r=>r.json())
      .then(data=>{if(live&&data?.ok&&Array.isArray(data.users))setTargets(data.users)})
      .catch(()=>{})
      .finally(()=>{if(live)setLoadingList(false)});
    return()=>{live=false};
  },[pw]);

  const pick=p=>{setSel(p.id);setText(p.text);setBtnText(p.btn)};

  const start=async()=>{
    if(!text.trim()||running||targets.length===0)return;
    stopRef.stop=false;setRunning(true);setDone(0);setOkCnt(0);setFailCnt(0);setLastErr('');
    let sent=0,failed=0,firstErr='';
    for(let i=0;i<targets.length;i+=4){
      if(stopRef.stop)break;
      const batch=targets.slice(i,i+4);
      await Promise.all(batch.map(async u=>{
        const msg=text.replaceAll('{name}',u.first_name||u.username||'Miner');
        try{
          const r=await fetch('/api/admin-dm',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({pw,telegram_id:u.telegram_id,text:msg,btnText})});
          const data=await r.json().catch(()=>({}));
          if(r.ok&&data.ok)sent++;
          else{failed++;if(!firstErr)firstErr=data.error||'Send failed'}
        }catch(e){failed++;if(!firstErr)firstErr=e.message}
      }));
      setDone(Math.min(targets.length,i+batch.length));setOkCnt(sent);setFailCnt(failed);
      if(firstErr)setLastErr(firstErr);
      if(i+4<targets.length&&!stopRef.stop)await new Promise(r=>setTimeout(r,250));
    }
    setRunning(false);
    toast('success','Broadcast finished',`Delivered: ${sent} · Failed: ${failed}`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm p-4 flex items-center justify-center" onClick={()=>!running&&onClose()}>
      <div className="card w-full max-w-md max-h-[90vh] overflow-y-auto p-4 space-y-3.5 shadow-pop" onClick={e=>e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="lbl">Broadcast to All Miners</p>
            <p className="font-bold text-sm text-ink mt-0.5">{loadingList?'Loading all users…':`${targets.length} active users (100% database)`}</p>
          </div>
          <button disabled={running} onClick={onClose} className="w-8 h-8 rounded-lg bg-slate-100 text-slate-500 grid place-items-center shrink-0"><X size={15}/></button>
        </div>
        <div className="flex flex-wrap gap-1.5">{BCAST_PRESETS.map(p=><button key={p.id} type="button" disabled={running} onClick={()=>pick(p)} className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition ${sel===p.id?'bg-violet-600 text-white border-violet-600':'bg-slate-50 text-slate-600 border-slate-200'}`}>{p.label}</button>)}</div>
        <textarea rows={7} disabled={running} className="input text-xs leading-relaxed resize-none" value={text} onChange={e=>setText(e.target.value)}/>
        <input disabled={running} className="input text-xs" value={btnText} onChange={e=>setBtnText(e.target.value)}/>
        {(running||done>0)&&<div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-xs">
          <div className="flex justify-between font-semibold"><span>{running?'Sending…':'Completed'}</span><span className="num">{done} / {targets.length}</span></div>
          <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden"><div className="h-full bg-violet-600 transition-all" style={{width:`${targets.length?(done/targets.length)*100:0}%`}}/></div>
          <p className="num text-[11px] text-slate-500">✅ Delivered: {okCnt} · ❌ Blocked/Failed: {failCnt}</p>
          {lastErr&&<p className="text-[11px] text-rose-600">Note: {lastErr}</p>}
        </div>}
        <div className="flex gap-2 pt-1">
          {running?<button type="button" onClick={()=>{stopRef.stop=true}} className="btn-danger flex-1">Stop</button>:<button type="button" onClick={onClose} className="btn-soft flex-1">Close</button>}
          <button type="button" disabled={running||loadingList||!text.trim()||targets.length===0} onClick={start} className="btn-violet flex-1"><Megaphone size={13}/>{running?'Sending…':`Send to All (${targets.length})`}</button>
        </div>
      </div>
    </div>
  );
}

function AdminInner(){
  const [pw,setPw]=useState(''),[ok,setOk]=useState(false),[tab,setTab]=useState('Overview');
  if(!ok) return <div className="min-h-screen grid place-items-center p-6"><div className="card p-6 space-y-4 w-full max-w-sm"><Ico i={Lock}/><h1 className="text-xl">Admin Console</h1>
    <input type="password" className="input" placeholder="Admin password" onChange={e=>setPw(e.target.value)} onKeyDown={async e=>{if(e.key==='Enter'){const {data}=await sb.rpc('verify_admin_password',{pw});data?setOk(true):toast('error','Wrong password','Please try again')}}}/>
    <button onClick={async()=>{const {data}=await sb.rpc('verify_admin_password',{pw});data?setOk(true):toast('error','Wrong password','Please try again')}} className="btn-primary w-full !py-2.5 !text-sm">Enter</button></div></div>;
  const call=async(fn,a={})=>{const {data,error}=await sb.rpc(fn,{pw,...a});if(error){toast('error','Request failed',error.message);return null}if(fn!=='admin_list')toast('success','Saved');return data};
  return <div className="min-h-screen max-w-4xl mx-auto p-4 space-y-4">
    <div className="card p-3 flex flex-col sm:flex-row sm:items-center gap-2.5"><span className="flex items-center gap-2 pr-2 shrink-0"><Mark size={26}/><span className="text-sm font-bold">Admin</span></span>
      <div className="flex flex-wrap gap-1.5">{TABS.map(t=><button key={t} onClick={()=>setTab(t)} className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${tab===t?'bg-emerald-50 text-emerald-700 border border-emerald-200':'text-slate-500 border border-transparent hover:bg-slate-50'}`}>{t}</button>)}</div></div>
    {tab==='Offer Payouts'?<OfferPayoutsAdmin pw={pw}/>:tab==='Support'?<SupportAdmin pw={pw}/>:tab==='Creator Tasks'?<AdminCreatorTab pw={pw}/>:<Panel key={tab} tab={tab} call={call} pw={pw}/>}</div>;
}

function useList(call,what,q=''){const [d,setD]=useState(null);const load=useCallback(()=>call('admin_list',{what,q}).then(setD),[what,q]);useEffect(()=>{load()},[load]);return [d,load]}

function Panel({tab,call,pw}){
  const [q,setQ]=useState('');
  const [dmUser,setDmUser]=useState(null),[bcast,setBcast]=useState(false);
  const [cashMap,setCashMap]=useState({});
  const [d,load]=useList(call,{Overview:'stats',Ads:'ads',Settings:'settings',Tasks:'tasks',Machines:'machines',Deposits:'deposits',Withdrawals:'withdrawals',Users:'users'}[tab],q);

  const loadCash=useCallback(async(list)=>{
    if(tab!=='Users'||!Array.isArray(list)||list.length===0)return;
    try{
      const r=await fetch('/api/offer-hub',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({pw,action:'admin_cash_map',ids:list.map(x=>x.id)})
      });
      const j=await r.json().catch(()=>({}));
      if(j?.ok&&j.map)setCashMap(j.map);
    }catch{}
  },[tab,pw]);

  useEffect(()=>{loadCash(d);},[d,loadCash]);

  if(!d) return <p className="text-slate-400 text-sm">Loading…</p>;
  if(tab==='Overview') return <div className="grid grid-cols-2 md:grid-cols-3 gap-3">{Object.entries(d).map(([k,v])=>{const [I,c]=KPI[k]||[Users,'slate'];return <div key={k} className="card p-4 space-y-2"><Ico i={I} c={c}/><p className="num text-2xl font-bold">{k==='usdt_deposited'?'$'+f(v):v}</p><p className="lbl capitalize">{k.replaceAll('_',' ')}</p></div>})}</div>;
  if(tab==='Ads') return <div className="card p-4"><Form row={d} skip={['id']} onSave={async r=>{await call('admin_upsert',{tbl:'ad_settings',payload:{...r,id:1}});load()}}/></div>;
  if(tab==='Settings') return <Settings d={d} call={call} reload={load}/>;
  if(tab==='Tasks') return <Crud rows={d} tbl="tasks" call={call} load={load} blank={{title:'',description:'',reward:10,url:'',type:'one-time',active:true}}/>;
  if(tab==='Machines') return <Crud rows={d} tbl="machines" call={call} load={load} blank={{name:'',price_usdt:1,boost_pct:25,active:true}}/>;
  const Act=({a,b})=><><button onClick={a} className="btn-em">Approve</button><button onClick={b} className="btn-danger">Reject</button></>;
  if(tab==='Deposits') return <div className="space-y-2">{d.length===0&&<p className="text-sm text-slate-400">No deposits.</p>}{d.map(x=><div key={x.id} className="card p-3 flex flex-wrap gap-2 items-center text-xs"><span className="font-bold">@{x.username}</span><span className="num font-bold">${f(x.amount)}</span><Pill c={stat(x.status)}>{x.status}</Pill>
    <a className="text-emerald-700 underline font-semibold" target="_blank" rel="noreferrer" href={`https://bscscan.com/tx/${x.tx_hash}`}>BscScan ↗</a>{x.note&&<span className="text-slate-400">{x.note}</span>}
    {x.status==='pending'&&<span className="ml-auto flex gap-1"><Act a={async()=>{await call('admin_approve_deposit',{did:x.id,approve:true});load()}} b={async()=>{await call('admin_approve_deposit',{did:x.id,approve:false});load()}}/></span>}</div>)}</div>;
  if(tab==='Withdrawals') return <div className="space-y-2">{d.length===0&&<p className="text-sm text-slate-400">No withdrawals.</p>}{d.map(x=><div key={x.id} className="card p-3 flex flex-wrap gap-2 items-center text-xs"><span className="font-bold">@{x.username}</span><span className="num font-bold">{f(x.points)} pts</span><Pill c={stat(x.status)}>{x.status}</Pill><span className="num text-slate-400 break-all">{x.wallet}</span>
    {x.status==='pending'&&<span className="ml-auto flex gap-1"><button onClick={async()=>{await call('admin_withdrawal',{wid:x.id,approve:true});load()}} className="btn-em">Approve</button><button onClick={async()=>{await call('admin_withdrawal',{wid:x.id,approve:false});load()}} className="btn-danger">Reject + refund</button></span>}</div>)}</div>;

  const adj=async(u,dp,du,ban)=>{await call('admin_adjust_user',{uid:u.id,dp,du,ban});load()};
  const adjCash=async(u,amt)=>{
    if(!Number.isFinite(amt)||amt===0)return toast('error','Invalid amount','Enter e.g. 500 or -500');
    try{
      const r=await fetch('/api/offer-hub',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({pw,action:'admin_adjust',telegram_id:u.telegram_id,user_id:u.id,amount:amt})
      });
      const j=await r.json().catch(()=>({}));
      if(!r.ok||!j?.ok)return toast('error','Cash HNR update failed',j?.error||'Try again');
      toast('success','Cash HNR updated',`${amt>0?'+':''}${amt} Cash HNR · New: ${f(j.offer_points??0)}`);
      if(j.offer_points!==undefined)setCashMap(m=>({...m,[u.id]:Number(j.offer_points)}));
      load();
    }catch(e){toast('error','Network error',e.message)}
  };

  return <div className="space-y-3">
    {dmUser&&<DmModal user={dmUser} pw={pw} onClose={()=>setDmUser(null)}/>}
    {bcast&&<BroadcastModal users={d} pw={pw} onClose={()=>setBcast(false)}/>}
    <div className="flex gap-2">
      <div className="relative flex-1"><Search size={14} className="absolute left-3 top-3.5 text-slate-400"/><input className="input !pl-9" placeholder="Search username / name / Telegram ID, press Enter" onKeyDown={e=>e.key==='Enter'&&setQ(e.target.value)}/></div>
      <button type="button" onClick={()=>setBcast(true)} className="btn-violet shrink-0"><Megaphone size={13}/>Broadcast All</button>
    </div>
    {d.map(u=><div key={u.id} className="card p-3 space-y-2 text-xs"><div className="flex items-center gap-2"><span className="font-bold text-sm">@{u.username||u.first_name}</span><span className="num text-slate-400">{u.telegram_id}</span>{u.eligible&&<Pill c="green">Eligible</Pill>}{u.banned&&<Pill c="rose">Banned</Pill>}</div>
      <p className="num text-slate-500">{f(u.points)} pts · <span className="text-emerald-700 font-semibold">{f(cashMap[u.id]??u.offer_points??0)} Cash HNR</span> · ${f(u.usdt)} · {u.sessions_done} sessions · {u.verified_refs} refs</p>
      <div className="flex flex-wrap gap-1.5">
        <button className="btn-soft" onClick={()=>ask({title:'Adjust points (± amount)',input:true,onOk:v=>adj(u,Number(v),0)})}>± Points</button>
        <button className="btn-soft !text-emerald-700 !border-emerald-200 !bg-emerald-50/70" onClick={()=>ask({title:'Adjust Cash HNR (± amount)',input:true,onOk:v=>adjCash(u,Number(v))})}>± Cash HNR</button>
        <button className="btn-soft" onClick={()=>ask({title:'Adjust USDT (± amount)',input:true,onOk:v=>adj(u,0,Number(v))})}>± USDT</button>
        <button className={u.banned?'btn-em':'btn-danger'} onClick={()=>adj(u,0,0,!u.banned)}>{u.banned?'Unban':'Ban'}</button>
        {u.telegram_id&&<button className="btn-amber" onClick={()=>setDmUser(u)}><Send size={12}/>Send Msg</button>}
      </div></div>)}
  </div>;
}

function Form({row,skip=[],onSave}){
  const [r,setR]=useState(row);
  return <div className="space-y-3">{Object.keys(r).filter(k=>!skip.includes(k)).map(k=><label key={k} className="flex items-center gap-3"><span className="w-28 shrink-0 lbl capitalize">{k.replaceAll('_',' ')}</span>
    {typeof r[k]==='boolean'?<Sw v={r[k]} on={v=>setR({...r,[k]:v})}/>
     :k==='type'?<select className="input" value={r[k]} onChange={e=>setR({...r,[k]:e.target.value})}><option>one-time</option><option>daily</option><option>ad</option></select>
     :<input className="input" value={r[k]??''} onChange={e=>setR({...r,[k]:typeof row[k]==='number'?Number(e.target.value):e.target.value})}/>}</label>)}
    <button onClick={()=>onSave(r)} className="btn-primary"><Save size={13}/>Save</button></div>;
}

function Crud({rows,tbl,call,load,blank}){
  const [list,setList]=useState(rows);
  return <div className="space-y-3">{list.map((r,i)=><div key={r.id??'n'+i} className="card p-4 space-y-3"><Form row={r} skip={['id']} onSave={async x=>{await call('admin_upsert',{tbl,payload:x});load()}}/>
    {r.id&&<button className="btn-danger" onClick={()=>ask({title:'Delete this item?',onOk:async()=>{await call('admin_delete',{tbl,rid:r.id});load()}})}><Trash2 size={13}/>Delete</button>}</div>)}
    <button onClick={()=>setList([...list,blank])} className="btn-soft"><Plus size={13}/>Add new</button></div>;
}

function Settings({d,call,reload}){
  const [s,setS]=useState(d),[o,setO]=useState(''),[n,setN]=useState('');
  const save=async k=>{await call('admin_set_setting',{k,v:String(s[k])});reload()};
  return <div className="space-y-3">
    <div className="card p-4 space-y-3"><p className="font-extrabold text-sm">USDT BEP20 Deposit Address</p><input className="input num" value={s.deposit_address||''} onChange={e=>setS({...s,deposit_address:e.target.value})}/>
      <button className="btn-primary" onClick={()=>save('deposit_address')}><Save size={13}/>Save address</button></div>
    <div className="card p-4 space-y-3"><p className="font-extrabold text-sm">Halving Stage</p>
      <select className="input" value={s.halving_mode} onChange={e=>setS({...s,halving_mode:e.target.value})}><option value="auto">Auto (user milestones)</option><option value="manual">Manual override</option></select>
      <input className="input num" type="number" min="0" max="10" value={s.halving_stage} onChange={e=>setS({...s,halving_stage:e.target.value})}/>
      <button className="btn-primary" onClick={async()=>{await save('halving_mode');await save('halving_stage')}}><Save size={13}/>Save halving</button></div>
    <div className="card p-4 space-y-3"><p className="font-extrabold text-sm">Change Admin Password</p><input type="password" className="input" placeholder="Current password" onChange={e=>setO(e.target.value)}/><input type="password" className="input" placeholder="New password" onChange={e=>setN(e.target.value)}/>
      <button className="btn-amber" onClick={async()=>{const {error}=await sb.rpc('change_admin_password',{old_pw:o,new_pw:n});error?toast('error','Could not change',error.message):toast('success','Password changed','Reload and log in again')}}>Change password</button></div></div>;
}

export default function Admin(){return <><Toaster/><Prompt/><AdminInner/></>}
