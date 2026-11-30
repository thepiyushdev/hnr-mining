import {useEffect,useState} from 'react';import {Copy,Share2,Gift,Users,BadgeCheck,Percent} from 'lucide-react';import {sb} from '../lib/supabase';import {refLink,shareRef} from '../lib/tg';import {Ico,Pill,Sk,copyText} from '../components/ui.jsx';
export default function Refer(){
  const [p,setP]=useState(null);useEffect(()=>{sb.rpc('get_profile').then(({data})=>setP(data))},[]);
  if(!p) return <div className="p-4 space-y-4"><Sk c="h-40"/><Sk c="h-28"/><div className="grid grid-cols-2 gap-3"><Sk c="h-16"/><Sk c="h-16"/></div><Sk c="h-32"/></div>;const link=refLink(p.ref_code);
  return <div className="p-4 space-y-4">
    <div className="relative overflow-hidden rounded-3xl p-5 text-white bg-gradient-to-br from-indigo-600 via-indigo-600 to-blue-600 shadow-[0_18px_40px_-14px_rgba(79,70,229,.6)]">
      <span className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-white/10"/><Gift size={28} className="text-amber-300"/>
      <h2 className="text-xl mt-2">Invite friends, earn forever</h2>
      <div className="flex gap-2 mt-3"><span className="pill bg-white/15 !text-xs !px-3 !py-1"><Gift size={12}/>500 Pts bonus</span><span className="pill bg-amber-400 text-amber-950 !text-xs !px-3 !py-1"><Percent size={12}/>10% lifetime</span></div>
      <p className="text-[11px] text-indigo-100 mt-3">Rewards unlock once your friend claims their 1st 3-hour session (Verified).</p></div>
    <div className="card p-3 space-y-3"><div className="rounded-xl bg-slate-50 border border-dashed border-slate-300 p-3"><p className="lbl mb-1">Your referral link</p><p className="num text-[11px] break-all text-indigo-600">{link}</p></div>
      <div className="grid grid-cols-3 gap-2"><button onClick={()=>copyText(link,'Referral link copied')} className="btn-soft"><Copy size={14}/>Copy</button>
        <button onClick={()=>shareRef(p.ref_code)} className="btn-primary col-span-2 !py-2.5 !text-sm"><Share2 size={15}/>Share on Telegram</button></div></div>
    <div className="grid grid-cols-2 gap-3"><div className="card p-3 flex items-center gap-3"><Ico i={Users} c="indigo"/><div><p className="num text-xl font-bold">{p.referrals.length}</p><p className="lbl">Total invited</p></div></div>
      <div className="card p-3 flex items-center gap-3"><Ico i={BadgeCheck} c="emerald"/><div><p className="num text-xl font-bold">{p.verified_refs}</p><p className="lbl">Verified</p></div></div></div>
    <div className="card divide-y divide-slate-100">{p.referrals.length===0&&<p className="p-6 text-center text-sm text-slate-400">No invites yet — share your link!</p>}
      {p.referrals.map((r,i)=><div key={i} className="p-3 flex items-center gap-3"><span className="w-9 h-9 rounded-full bg-indigo-50 text-indigo-600 grid place-items-center font-extrabold text-sm">{(r.name||'U')[0].toUpperCase()}</span>
        <span className="flex-1 text-sm font-semibold">{r.name}</span><Pill c={r.verified?'green':'amber'}>{r.verified?'Verified':'Pending'}</Pill></div>)}</div></div>;
}
