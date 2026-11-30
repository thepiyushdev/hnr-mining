import {useEffect,useState,useCallback} from 'react';import {sb} from '../lib/supabase';
const TABS=['Overview','Ads','Settings','Tasks','Machines','Deposits','Withdrawals','Users'];
const I='bg-black/40 p-1 rounded text-xs w-full';
export default function Admin(){
  const [pw,setPw]=useState(''),[ok,setOk]=useState(false),[tab,setTab]=useState('Overview');
  if(!ok) return <div className="min-h-screen bg-obsidian text-white grid place-items-center p-6"><div className="glass p-5 space-y-3 w-full max-w-sm"><h1 className="font-bold text-amber-400">Admin</h1>
    <input type="password" className="w-full bg-black/40 p-2 rounded" placeholder="Password" onChange={e=>setPw(e.target.value)}/>
    <button onClick={async()=>{const {data}=await sb.rpc('verify_admin_password',{pw});data?setOk(true):alert('Wrong password')}} className="w-full py-2 rounded bg-emerald-500 text-black font-semibold">Enter</button></div></div>;
  const call=async(fn,a={})=>{const {data,error}=await sb.rpc(fn,{pw,...a});if(error){alert(error.message);return null}return data};
  return <div className="min-h-screen bg-obsidian text-white p-3 max-w-3xl mx-auto"><div className="flex flex-wrap gap-1 mb-4">{TABS.map(t=><button key={t} onClick={()=>setTab(t)} className={`px-3 py-1 rounded text-xs ${tab===t?'bg-emerald-500 text-black':'bg-white/10'}`}>{t}</button>)}</div>
    <Panel key={tab} tab={tab} call={call}/></div>;
}
function useList(call,what,q=''){const [d,setD]=useState(null);const load=useCallback(()=>call('admin_list',{what,q}).then(setD),[what,q]);useEffect(()=>{load()},[load]);return [d,load]}
function Panel({tab,call}){
  const [q,setQ]=useState('');
  const [d,load]=useList(call,{Overview:'stats',Ads:'ads',Settings:'settings',Tasks:'tasks',Machines:'machines',Deposits:'deposits',Withdrawals:'withdrawals',Users:'users'}[tab],q);
  if(!d) return <p className="text-zinc-500">Loading…</p>;
  if(tab==='Overview') return <div className="grid grid-cols-2 gap-2">{Object.entries(d).map(([k,v])=><div key={k} className="glass p-3"><p className="text-xs text-zinc-400">{k.replace('_',' ')}</p><p className="text-xl font-bold text-emerald-400">{v}</p></div>)}</div>;
  if(tab==='Ads') return <Form row={d} skip={['id']} onSave={async r=>{await call('admin_upsert',{tbl:'ad_settings',payload:{...r,id:1}});load()}}/>;
  if(tab==='Settings') return <Settings d={d} call={call} reload={load}/>;
  if(tab==='Tasks') return <Crud rows={d} tbl="tasks" call={call} load={load} blank={{title:'',description:'',reward:10,url:'',type:'one-time',active:true}}/>;
  if(tab==='Machines') return <Crud rows={d} tbl="machines" call={call} load={load} blank={{name:'',price_usdt:1,boost_pct:25,active:true}}/>;
  if(tab==='Deposits') return <div className="space-y-2">{d.map(x=><div key={x.id} className="glass p-2 text-xs flex flex-wrap gap-2 items-center"><span>@{x.username} ${x.amount}</span><span className="text-amber-400">{x.status}</span>
    <a className="text-emerald-400 underline" target="_blank" href={`https://bscscan.com/tx/${x.tx_hash}`}>BscScan</a>{x.note&&<span className="text-zinc-400">{x.note}</span>}
    {x.status==='pending'&&<><button onClick={async()=>{await call('admin_approve_deposit',{did:x.id,approve:true});load()}} className="px-2 bg-emerald-500 text-black rounded">Approve</button>
    <button onClick={async()=>{await call('admin_approve_deposit',{did:x.id,approve:false});load()}} className="px-2 bg-red-500 rounded">Reject</button></>}</div>)}</div>;
  if(tab==='Withdrawals') return <div className="space-y-2">{d.map(x=><div key={x.id} className="glass p-2 text-xs flex flex-wrap gap-2 items-center"><span>@{x.username} {x.points} pts</span><span className="break-all">{x.wallet}</span><span className="text-amber-400">{x.status}</span>
    {x.status==='pending'&&<><button onClick={async()=>{await call('admin_withdrawal',{wid:x.id,approve:true});load()}} className="px-2 bg-emerald-500 text-black rounded">Mark paid</button>
    <button onClick={async()=>{await call('admin_withdrawal',{wid:x.id,approve:false});load()}} className="px-2 bg-red-500 rounded">Reject+refund</button></>}</div>)}</div>;
  const adj=async(u,dp,du,ban)=>{await call('admin_adjust_user',{uid:u.id,dp,du,ban});load()};
  return <div className="space-y-2"><input className={I} placeholder="Search username / name / telegram id (Enter)" onKeyDown={e=>e.key==='Enter'&&setQ(e.target.value)}/>
    {d.map(u=><div key={u.id} className="glass p-2 text-xs space-y-1"><p>@{u.username||u.first_name} · {u.telegram_id} {u.eligible&&'✅'} {u.banned&&'🚫'}</p><p>{Number(u.points).toFixed(2)} pts · ${Number(u.usdt).toFixed(2)} · {u.sessions_done} sessions · {u.verified_refs} refs</p>
      <div className="flex gap-1"><button className="px-2 bg-white/10 rounded" onClick={()=>{const v=prompt('Points ± ?');v&&adj(u,Number(v),0)}}>±Pts</button><button className="px-2 bg-white/10 rounded" onClick={()=>{const v=prompt('USDT ± ?');v&&adj(u,0,Number(v))}}>±USDT</button>
      <button className="px-2 bg-red-500/70 rounded" onClick={()=>adj(u,0,0,!u.banned)}>{u.banned?'Unban':'Ban'}</button></div></div>)}</div>;
}
function Form({row,skip=[],onSave}){
  const [r,setR]=useState(row);
  return <div className="space-y-2">{Object.keys(r).filter(k=>!skip.includes(k)).map(k=><label key={k} className="flex items-center gap-2 text-xs"><span className="w-32 text-zinc-400">{k}</span>
    {typeof r[k]==='boolean'?<input type="checkbox" checked={r[k]} onChange={e=>setR({...r,[k]:e.target.checked})}/>:<input className={I} value={r[k]??''} onChange={e=>setR({...r,[k]:typeof row[k]==='number'?Number(e.target.value):e.target.value})}/>}</label>)}
    <button onClick={()=>onSave(r)} className="px-4 py-1 rounded bg-emerald-500 text-black text-sm font-semibold">Save</button></div>;
}
function Crud({rows,tbl,call,load,blank}){
  const [list,setList]=useState(rows);
  return <div className="space-y-2">{list.map((r,i)=><div key={r.id??'n'+i} className="glass p-2 space-y-1"><Form row={r} skip={['id']} onSave={async x=>{await call('admin_upsert',{tbl,payload:x});load()}}/>
    {r.id&&<button className="text-xs text-red-400" onClick={async()=>{if(confirm('Delete?')){await call('admin_delete',{tbl,rid:r.id});load()}}}>Delete</button>}</div>)}
    <button onClick={()=>setList([...list,blank])} className="px-3 py-1 rounded bg-white/10 text-xs">+ Add</button></div>;
}
function Settings({d,call,reload}){
  const [s,setS]=useState(d),[o,setO]=useState(''),[n,setN]=useState('');
  const save=async k=>{await call('admin_set_setting',{k,v:String(s[k])});reload()};
  return <div className="space-y-3 text-xs">
    <div className="glass p-3 space-y-2"><p className="font-semibold">Halving</p>
      <select className={I} value={s.halving_mode} onChange={e=>setS({...s,halving_mode:e.target.value})}><option value="auto">Auto (user milestones)</option><option value="manual">Manual override</option></select>
      <input className={I} type="number" min="0" max="10" value={s.halving_stage} onChange={e=>setS({...s,halving_stage:e.target.value})}/>
      <button className="px-3 py-1 bg-emerald-500 text-black rounded" onClick={async()=>{await save('halving_mode');await save('halving_stage')}}>Save halving</button></div>
    <div className="glass p-3 space-y-2"><p className="font-semibold">BEP20 deposit address</p><input className={I} value={s.deposit_address} onChange={e=>setS({...s,deposit_address:e.target.value})}/>
      <button className="px-3 py-1 bg-emerald-500 text-black rounded" onClick={()=>save('deposit_address')}>Save</button></div>
    <div className="glass p-3 space-y-2"><p className="font-semibold">Change admin password</p><input type="password" className={I} placeholder="Current" onChange={e=>setO(e.target.value)}/><input type="password" className={I} placeholder="New" onChange={e=>setN(e.target.value)}/>
      <button className="px-3 py-1 bg-amber-400 text-black rounded" onClick={async()=>{const {error}=await sb.rpc('change_admin_password',{old_pw:o,new_pw:n});alert(error?error.message:'Changed — reload and log in again')}}>Change</button></div></div>;
}
