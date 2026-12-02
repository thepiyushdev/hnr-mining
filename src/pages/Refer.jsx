import {useEffect,useState} from 'react';import {Copy,Share2,Gift,Users,BadgeCheck,Percent,Link2,Pickaxe,Coins} from 'lucide-react';import {sb} from '../lib/supabase';import {refLink,shareRef} from '../lib/tg';import {Ico,Pill,Sk,Sec,copyText} from '../components/ui.jsx';
export default function Refer(){
  const [p,setP]=useState(null);useEffect(()=>{sb.rpc('get_profile').then(({data})=>setP(data))},[]);
  if(!p) return <div className="p-4 space-y-3.5"><Sk c="h-52"/><Sk c="h-32"/><div className="grid grid-cols-2 gap-3"><Sk c="h-20"/><Sk c="h-20"/></div><Sk c="h-36"/></div>;const link=refLink(p.ref_code);
  return <div className="p-4 space-y-3.5">
    <div className="relative overflow-hidden rounded-3xl p-5 text-white bg-g-hero-rose bg-[length:220%_220%] animate-gradx shadow-hero">
      <span className="absolute inset-0 opacity-[.08]" style={{backgroundImage:'repeating-linear-gradient(135deg,#fff 0 1px,transparent 1px 16px)'}}/>
      <span className="absolute -right-12 -top-12 w-44 h-44 rounded-full border border-white/10"/>
      <p className="relative text-[10px] font-semibold uppercase tracking-[0.12em] text-white/[0.85]">Referral program</p>
      <h2 className="relative text-xl leading-snug mt-2 !text-white">Invite friends.<br/>Earn on every session.</h2>
      <div className="relative grid grid-cols-2 gap-2.5 mt-5">
        <div className="rounded-2xl bg-white/[0.12] border border-white/[0.15] p-3"><Gift size={16} className="text-white"/><p className="num text-2xl font-bold mt-2">+500</p><p className="text-[10px] font-semibold uppercase tracking-wider text-white/[0.85]">HNR bonus</p></div>
        <div className="rounded-2xl bg-white/[0.12] border border-white/[0.15] p-3"><Percent size={16} className="text-white"/><p className="num text-2xl font-bold mt-2">10%</p><p className="text-[10px] font-semibold uppercase tracking-wider text-white/[0.85]">Lifetime commission</p></div></div>
    </div>
    <div className="card p-4 space-y-3">
      <div className="inset p-3"><p className="lbl mb-1.5 flex items-center gap-1"><Link2 size={11}/>Your referral link</p><p className="num text-[11px] break-all text-violet-700 leading-relaxed">{link}</p></div>
      <div className="grid grid-cols-3 gap-2"><button onClick={()=>copyText(link,'Referral link copied')} className="btn-soft"><Copy size={14}/>Copy</button>
        <button onClick={()=>shareRef(p.ref_code)} className="btn-rose col-span-2"><Share2 size={14}/>Share on Telegram</button></div></div>
    <div className="card p-4 space-y-3"><Sec i={Pickaxe} t="How it works" c="rose"/>
      {[[Share2,'Share your link','Send it to friends or post it in your groups.'],[Pickaxe,'Friend mines','They join and claim their first 3-hour session.'],[Coins,'You earn','Get +500 HNR once verified, plus 10% of their mining for life.']].map(([I,t,d],i)=><div key={t} className="flex items-start gap-3">
        <span className={`w-6 h-6 shrink-0 rounded-full text-white grid place-items-center num text-[11px] font-bold ${['bg-g-violet shadow-glow-violet','bg-g-amber shadow-glow-amber','bg-g-emerald shadow-glow-emerald'][i]}`}>{i+1}</span>
        <div><p className="text-[13px] font-semibold leading-tight">{t}</p><p className="text-[11px] text-slate-500 mt-0.5">{d}</p></div></div>)}</div>
    <div className="grid grid-cols-2 gap-3"><div className="card p-3.5 flex items-center gap-3"><Ico i={Users} c="violet"/><div><p className="num text-xl font-bold leading-none">{p.referrals.length}</p><p className="lbl mt-1.5">Total invited</p></div></div>
      <div className="card p-3.5 flex items-center gap-3"><Ico i={BadgeCheck}/><div><p className="num text-xl font-bold leading-none">{p.verified_refs}</p><p className="lbl mt-1.5">Verified</p></div></div></div>
    <div className="card divide-y divide-slate-100 overflow-hidden">{p.referrals.length===0&&<p className="p-6 text-center text-sm text-slate-400">No invites yet — share your link to get started.</p>}
      {p.referrals.map((r,i)=><div key={i} className="p-3.5 flex items-center gap-3"><span className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 grid place-items-center font-semibold text-sm">{(r.name||'U')[0].toUpperCase()}</span>
        <span className="flex-1 text-sm font-medium truncate">{r.name}</span><Pill c={r.verified?'green':'amber'}>{r.verified?'Verified':'Pending'}</Pill></div>)}</div></div>;
}
