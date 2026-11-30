import {useEffect,useState} from 'react';import {X} from 'lucide-react';import {sb} from '../lib/supabase';import {tg} from '../lib/tg';
export default function Profile({onClose}){
  const [p,setP]=useState(null);useEffect(()=>{sb.rpc('get_profile').then(({data})=>setP(data))},[]);
  const row=(a,b)=><div className="flex justify-between text-sm"><span className="text-zinc-400">{a}</span><span>{b}</span></div>;
  return <div className="fixed inset-0 z-40 bg-black/70 flex items-end" onClick={onClose}><div className="max-w-md mx-auto w-full glass bg-zinc-900 p-5 space-y-3 rounded-b-none" onClick={e=>e.stopPropagation()}>
    <div className="flex justify-between"><p className="font-bold text-emerald-400">{p?.first_name||'Profile'} {p?.username&&`@${p.username}`}</p><button onClick={onClose}><X size={18}/></button></div>
    {p&&<>{row('Telegram ID',p.telegram_id)}{row('Eligibility',p.eligible?'✅ Eligible':'⏳ In progress')}{row('Total sessions',p.sessions_done)}{row('Verified referrals',p.verified_refs)}
    {row('Active machines',p.machines.length?p.machines.map(m=>m.name).join(', '):'None')}</>}
    <button onClick={async()=>{await sb.auth.signOut();tg?.close?tg.close():location.reload()}} className="w-full py-2 rounded bg-white/10 text-sm">Sign out</button></div></div>;
}
