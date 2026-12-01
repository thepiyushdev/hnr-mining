import {useEffect,useState} from 'react';import {X,User,LogOut,BadgeCheck,Clock} from 'lucide-react';import {sb} from '../lib/supabase';import {tg} from '../lib/tg';import {Pill,Sk} from '../components/ui.jsx';
export default function Profile({onClose}){
  const [p,setP]=useState(null);useEffect(()=>{sb.rpc('get_profile').then(({data})=>setP(data))},[]);
  const photo=tg?.initDataUnsafe?.user?.photo_url||p?.avatar_url;
  return <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-end" onClick={onClose}>
    <div className="max-w-md mx-auto w-full bg-surface border-t border-white/[0.08] rounded-t-2xl p-5 space-y-4" onClick={e=>e.stopPropagation()}>
      <div className="w-10 h-1 rounded-full bg-white/15 mx-auto"/>
      <div className="flex items-center gap-3"><span className="w-14 h-14 rounded-xl border border-white/[0.08] bg-white/[0.04] text-slate-600 grid place-items-center overflow-hidden">{photo?<img src={photo} className="w-full h-full object-cover"/>:<User/>}</span>
        <div className="flex-1"><p className="font-extrabold">{p?.first_name||'Profile'}</p><p className="text-xs text-slate-400">{p?.username&&`@${p.username} · `}ID <span className="num">{p?.telegram_id}</span></p></div>
        <button onClick={onClose} className="btn-soft !p-2"><X size={16}/></button></div>
      {!p&&<Sk c="h-28"/>}{p&&<><Pill c={p.eligible?'green':'amber'}>{p.eligible?<><BadgeCheck size={12}/>Eligible for Top 20,000</>:<><Clock size={12}/>Eligibility in progress</>}</Pill>
      <div className="grid grid-cols-3 gap-2">{[['Sessions',p.sessions_done],['Verified refs',p.verified_refs],['Machines',p.machines.length]].map(([l,v])=><div key={l} className="rounded-xl bg-[#101012] border border-white/[0.06] p-3 text-center"><p className="num text-lg font-bold">{v}</p><p className="text-[10px] text-slate-400 font-semibold">{l}</p></div>)}</div>
      <div><p className="lbl mb-1.5">Active machines</p><div className="flex flex-wrap gap-1.5">{p.machines.length?p.machines.map((m,i)=><Pill key={i} c="indigo">{m.name} +{m.boost}%</Pill>):<span className="text-xs text-slate-400">None yet</span>}</div></div></>}
      <button onClick={async()=>{await sb.auth.signOut();tg?.close?tg.close():location.reload()}} className="btn-soft w-full !py-2.5"><LogOut size={14}/>Sign out</button></div></div>;
}
