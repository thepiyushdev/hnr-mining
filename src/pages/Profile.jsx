import {useEffect,useState} from 'react';import {X,User,LogOut,BadgeCheck,Clock,Pickaxe,Users,Cpu,Music,Volume2} from 'lucide-react';import {sb} from '../lib/supabase';import {tg} from '../lib/tg';import {Pill,Sk,Ico,Switch} from '../components/ui.jsx';import {useSound,setMusic,setSfx} from '../lib/sound.js';
export default function Profile({onClose}){
  const [p,setP]=useState(null);useEffect(()=>{sb.rpc('get_profile').then(({data})=>setP(data))},[]);
  const snd=useSound();
  const photo=tg?.initDataUnsafe?.user?.photo_url||p?.avatar_url;
  return <div className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm flex items-end animate-fade" onClick={onClose}>
    <div className="max-w-md mx-auto w-full bg-white rounded-t-3xl p-5 pb-8 space-y-5 shadow-pop border-t border-slate-200" onClick={e=>e.stopPropagation()}>
      <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto"/>
      <div className="flex items-center gap-3.5"><span className="w-14 h-14 rounded-2xl bg-slate-100 border border-slate-200 text-slate-500 grid place-items-center overflow-hidden">{photo?<img src={photo} className="w-full h-full object-cover"/>:<User/>}</span>
        <div className="flex-1 min-w-0"><p className="font-bold text-lg leading-tight truncate">{p?.first_name||'Profile'}</p><p className="text-xs text-slate-500 mt-0.5 truncate">{p?.username&&`@${p.username} · `}ID <span className="num">{p?.telegram_id}</span></p></div>
        <button onClick={onClose} aria-label="Close" className="btn-soft !p-2"><X size={16}/></button></div>
      {!p&&<Sk c="h-28"/>}
      {p&&<><Pill c={p.eligible?'green':'slate'}>{p.eligible?<><BadgeCheck size={11}/>Eligible for Top 20,000</>:<><Clock size={11}/>Eligibility in progress</>}</Pill>
      <div className="grid grid-cols-3 gap-2">{[[Pickaxe,'Sessions',p.sessions_done],[Users,'Verified refs',p.verified_refs],[Cpu,'Machines',p.machines.length]].map(([I,l,v])=><div key={l} className="inset p-3 text-center"><I size={15} className="mx-auto text-emerald-600 mb-1.5"/><p className="num text-lg font-bold leading-none">{v}</p><p className="lbl mt-1.5 !text-[9px]">{l}</p></div>)}</div>
      <div><p className="lbl mb-2">Active machines</p><div className="flex flex-wrap gap-1.5">{p.machines.length?p.machines.map((m,i)=><Pill key={i} c="green">{m.name} +{m.boost}%</Pill>):<span className="text-xs text-slate-400">None yet</span>}</div></div></>}
      <div className="space-y-2"><p className="lbl">Sound</p>
        <div className="inset p-3 flex items-center gap-3"><Ico i={Music} c="violet" s={16}/><span className="flex-1 text-[13px] font-semibold">Background music</span><Switch v={snd.music} on={setMusic} c="violet"/></div>
        <div className="inset p-3 flex items-center gap-3"><Ico i={Volume2} c="sky" s={16}/><span className="flex-1 text-[13px] font-semibold">Sound effects</span><Switch v={snd.sfx} on={setSfx} c="sky"/></div></div>
      <button onClick={async()=>{await sb.auth.signOut();tg?.close?tg.close():location.reload()}} className="btn-soft w-full !py-3"><LogOut size={14}/>Sign out</button></div></div>;
}
