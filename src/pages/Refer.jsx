import {useEffect,useState} from 'react';import {Copy,Share2,Gift,Users,BadgeCheck,Percent} from 'lucide-react';import {sb} from '../lib/supabase';import {refLink,shareRef} from '../lib/tg';import {Ico,Pill,Sk,copyText} from '../components/ui.jsx';
export default function Refer(){
  const [p,setP]=useState(null);useEffect(()=>{sb.rpc('get_profile').then(({data})=>setP(data))},[]);
  if(!p) return <div className="p-4 space-y-3"><Sk c="h-40"/><Sk c="h-28"/><div className="grid grid-cols-2 gap-3"><Sk c="h-16"/><Sk c="h-16"/></div><Sk c="h-32"/></div>;const link=refLink(p.ref_code);
  return <div className="p-4 space-y-3">
    <div className="card relative overflow-hidden p-4 space-y-3"><span className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent"/>
      <p className="lbl">Referral program</p><h2 className="text-lg">Invite friends, earn on every session</h2>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-[#0D1017] border border-white/[0.06] p-3"><Gift size={15} className="text-gold mb-1.5"/><p className="num text-xl font-bold">500</p><p className="lbl">Pts bonus</p></div>
        <div className="rounded-xl bg-[#0D1017] border border-white/[0.06] p-3"><Percent size={15} className="text-gold mb-1.5"/><p className="num text-xl font-bold">10%</p><p className="lbl">Lifetime commission</p></div></div>
      <p className="text-[11px] text-muted">Rewards unlock once your friend completes and claims their 1st 3-hour session (Verified).</p></div>
    <div className="card p-3 space-y-3"><div className="rounded-xl bg-[#0D1017] border border-white/[0.08] p-3"><p className="lbl mb-1">Your referral link</p><p className="num text-[11px] break-all text-gold">{link}</p></div>
      <div className="grid grid-cols-3 gap-2"><button onClick={()=>copyText(link,'Referral link copied')} className="btn-soft"><Copy size={14}/>Copy</button>
        <button onClick={()=>shareRef(p.ref_code)} className="btn-primary col-span-2"><Share2 size={14}/>Share on Telegram</button></div></div>
    <div className="grid grid-cols-2 gap-3"><div className="card p-3 flex items-center gap-3"><Ico i={Users} c="indigo"/><div><p className="num text-xl font-bold">{p.referrals.length}</p><p className="lbl">Total invited</p></div></div>
      <div className="card p-3 flex items-center gap-3"><Ico i={BadgeCheck} c="emerald"/><div><p className="num text-xl font-bold">{p.verified_refs}</p><p className="lbl">Verified</p></div></div></div>
    <div className="card divide-y divide-white/[0.06]">{p.referrals.length===0&&<p className="p-6 text-center text-sm text-muted">No invites yet — share your link.</p>}
      {p.referrals.map((r,i)=><div key={i} className="p-3 flex items-center gap-3"><span className="w-9 h-9 rounded-lg bg-white/[0.05] border border-white/[0.08] text-slate-600 grid place-items-center font-semibold text-sm">{(r.name||'U')[0].toUpperCase()}</span>
        <span className="flex-1 text-sm font-medium">{r.name}</span><Pill c={r.verified?'green':'amber'}>{r.verified?'Verified':'Pending'}</Pill></div>)}</div></div>;
}
