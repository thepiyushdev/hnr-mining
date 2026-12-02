import {useState} from 'react';import {Pickaxe,Zap,Clock,Gift,Check,ArrowRight} from 'lucide-react';import '../engage.css';import {f} from './ui.jsx';
const KEY='hnr_welcome_v1';
/* First-timers only (no session ever). Sheet on first open; if dismissed it collapses into an inline CTA until the first session. */
export default function WelcomePass({s,onStart}){
  const first=!!s&&!(s.session&&s.session.id);
  const [open,setOpen]=useState(()=>{try{return localStorage.getItem(KEY)!=='1'}catch{return true}});
  if(!first) return null;
  const close=()=>{setOpen(false);try{localStorage.setItem(KEY,'1')}catch{}};
  const start=()=>{close();onStart?.()};
  if(!open) return <button onClick={start} className="card w-full p-3.5 flex items-center gap-3 text-left bg-gradient-to-r from-violet-50 to-emerald-50 !border-violet-200 active:scale-[.98] transition">
    <span className="w-10 h-10 rounded-xl bg-g-violet text-white grid place-items-center shadow-glow-violet animate-float"><Pickaxe size={18}/></span>
    <span className="flex-1"><b className="block text-sm leading-tight">Start your free 3h session</b><span className="text-[11px] text-slate-500">Welcome Pass · no deposit needed</span></span><ArrowRight size={16} className="text-violet-500"/></button>;
  return <div className="fixed inset-0 z-[65] bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center animate-fade" onClick={close}>
    <div className="hnr-sheet relative overflow-hidden max-w-md mx-auto w-full rounded-t-3xl bg-white p-5 pb-7 shadow-pop" onClick={e=>e.stopPropagation()}>
      <div className="relative overflow-hidden rounded-2xl p-5 text-white bg-g-hero-violet bg-[length:220%_220%] animate-gradx">
        <span className="absolute inset-y-0 w-1/3 bg-g-shine animate-sweep pointer-events-none"/>
        <p className="relative text-[10px] font-semibold uppercase tracking-[0.14em] text-white/80">Welcome Pass</p>
        <h2 className="relative text-[22px] leading-tight mt-1 !text-white">Mine free HNR<br/>every 3 hours</h2>
        <div className="relative grid grid-cols-2 gap-2 mt-4">
          <div className="rounded-xl bg-white/20 border border-white/25 p-2.5"><Zap size={14}/><p className="num text-lg font-bold mt-1 leading-none">{f(s.rate)}</p><p className="text-[10px] uppercase tracking-wider text-white/80 mt-1">pts/hr · Stage {s.stage}{Number(s.stage)===0?' max':''}</p></div>
          <div className="rounded-xl bg-white/20 border border-white/25 p-2.5"><Clock size={14}/><p className="num text-lg font-bold mt-1 leading-none">3h</p><p className="text-[10px] uppercase tracking-wider text-white/80 mt-1">per free session</p></div></div></div>
      <ul className="space-y-2 mt-4">{['No deposit needed — your first session is free','Claim your points when the timer ends','Boost the rate with ads and friends'].map(t=><li key={t} className="flex items-center gap-2.5 text-[13px] text-slate-700"><span className="w-5 h-5 rounded-full bg-emerald-50 text-emerald-600 grid place-items-center shrink-0"><Check size={12} strokeWidth={2.5}/></span>{t}</li>)}</ul>
      <button onClick={start} className="btn-violet w-full !py-3.5 !text-[15px] mt-5"><Gift size={16}/>Start Free 3h Mining</button>
      <button onClick={close} className="w-full text-center text-[12px] font-medium text-slate-400 mt-3 py-1">Maybe later</button></div></div>;
}
