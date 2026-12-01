import {useEffect,useState,useCallback} from 'react';import {Users,Pickaxe,BadgeCheck,Clock,Wallet,Lock,Plus,Trash2,Save,Search} from 'lucide-react';import {sb} from '../lib/supabase';import {Ico,Pill,Mark,stat,f,toast,Toaster,ask,Prompt} from '../components/ui.jsx';
const TABS=['Overview','Settings','Tasks','Ads','Machines','Deposits','Withdrawals','Users'];
const KPI={users:[Users,'indigo'],active_miners:[Pickaxe,'emerald'],eligible:[BadgeCheck,'emerald'],pending_deposits:[Clock,'amber'],usdt_deposited:[Wallet,'violet']};
const Sw=({v,on})=><button type="button" onClick={()=>on(!v)} className={`w-10 h-6 rounded-full p-0.5 transition ${v?'bg-emerald-500':'bg-slate-300'}`}><span className={`block w-5 h-5 rounded-full bg-white shadow-sm transition ${v?'translate-x-4':''}`}/></button>;
function AdminInner(){
  const [pw,setPw]=useState(''),[ok,setOk]=useState(false),[tab,setTab]=useState('Overview');
  if(!ok) return <div className="min-h-screen grid place-items-center p-6"><div className="card p-6 space-y-4 w-full max-w-sm"><Ico i={Lock}/><h1 className="text-xl">Admin Console</h1>
    <input type="password" className="input" placeholder="Admin password" onChange={e=>setPw(e.target.value)} onKeyDown={async e=>{if(e.key==='Enter'){const {data}=await sb.rpc('verify_admin_password',{pw});data?setOk(true):toast('error','Wrong password','Please try again')}}}/>
    <button onClick={async()=>{const {data}=await sb.rpc('verify_admin_password',{pw});data?setOk(true):toast('error','Wrong password','Please try again')}} className="btn-primary w-full !py-2.5 !text-sm">Enter</button></div></div>;
  const call=async(fn,a={})=>{const {data,error}=await sb.rpc(fn,{pw,...a});if(error){toast('error','Request failed',error.message);return null}if(fn!=='admin_list')toast('success','Saved');return data};
  return <div className="min-h-screen max-w-4xl mx-auto p-4 space-y-4">
    <div className="card p-3 flex items-center gap-3"><span className="flex items-center gap-2 pr-2 shrink-0"><Mark size={26}/><span className="text-sm font-bold">Admin</span></span>
      <div className="flex gap-1 overflow-x-auto">{TABS.map(t=><button key={t} onClick={()=>setTab(t)} className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${tab===t?'bg-emerald-50 text-emerald-700 border border-emerald-200':'text-slate-500 border border-transparent hover:bg-slate-50'}`}>{t}</button>)}</div></div>
    <Panel key={tab} tab={tab} call={call}/></div>;
}
function useList(call,what,q=''){const [d,setD]=useState(null);const load=useCallback(()=>call('admin_list',{what,q}).then(setD),[what,q]);useEffect(()=>{load()},[load]);return [d,load]}
function Panel({tab,call}){
  const [q,setQ]=useState('');
  const [d,load]=useList(call,{Overview:'stats',Ads:'ads',Settings:'settings',Tasks:'tasks',Machines:'machines',Deposits:'deposits',Withdrawals:'withdrawals',Users:'users'}[tab],q);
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
  return <div className="space-y-3"><div className="relative"><Search size={14} className="absolute left-3 top-3.5 text-slate-400"/><input className="input !pl-9" placeholder="Search username / name / Telegram ID, press Enter" onKeyDown={e=>e.key==='Enter'&&setQ(e.target.value)}/></div>
    {d.map(u=><div key={u.id} className="card p-3 space-y-2 text-xs"><div className="flex items-center gap-2"><span className="font-bold text-sm">@{u.username||u.first_name}</span><span className="num text-slate-400">{u.telegram_id}</span>{u.eligible&&<Pill c="green">Eligible</Pill>}{u.banned&&<Pill c="rose">Banned</Pill>}</div>
      <p className="num text-slate-500">{f(u.points)} pts · ${f(u.usdt)} · {u.sessions_done} sessions · {u.verified_refs} refs</p>
      <div className="flex gap-1.5"><button className="btn-soft" onClick={()=>ask({title:'Adjust points (± amount)',input:true,onOk:v=>adj(u,Number(v),0)})}>± Points</button><button className="btn-soft" onClick={()=>ask({title:'Adjust USDT (± amount)',input:true,onOk:v=>adj(u,0,Number(v))})}>± USDT</button>
        <button className={u.banned?'btn-em':'btn-danger'} onClick={()=>adj(u,0,0,!u.banned)}>{u.banned?'Unban':'Ban'}</button></div></div>)}</div>;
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
