import {useEffect,useState} from 'react';import {Check,XCircle,Info,CheckCircle2,ChevronDown} from 'lucide-react';import {tg} from '../lib/tg';
/* ---------- tones ---------- */
const TONE={emerald:'bg-emerald-50 text-emerald-600 border-emerald-100',slate:'bg-slate-100 text-slate-600 border-slate-200',sky:'bg-sky-50 text-sky-600 border-sky-100',rose:'bg-rose-50 text-rose-600 border-rose-100'};
const ALIAS={indigo:'emerald',amber:'emerald',violet:'slate',green:'emerald'};
const PT={green:'bg-emerald-50 text-emerald-700 border-emerald-200',amber:'bg-sky-50 text-sky-700 border-sky-200',indigo:'bg-emerald-50 text-emerald-700 border-emerald-200',slate:'bg-slate-100 text-slate-600 border-slate-200',rose:'bg-rose-50 text-rose-600 border-rose-200'};
export const f=n=>Number(n||0).toLocaleString(undefined,{maximumFractionDigits:2});
export const Ico=({i:I,c='emerald',s=18})=><span className={`w-9 h-9 shrink-0 rounded-xl grid place-items-center border ${TONE[ALIAS[c]||c]||TONE.emerald}`}><I size={s} strokeWidth={1.75}/></span>;
export const Pill=({c='slate',children})=><span className={`pill border ${PT[c]||PT.slate}`}>{children}</span>;
export const Dot=({on})=><span className={`w-1.5 h-1.5 rounded-full ${on?'bg-emerald-500 animate-pulse':'bg-slate-300'}`}/>;
export const Bar=({v,c='emerald',h='h-1.5'})=><div className={`${h} rounded-full bg-slate-100 overflow-hidden`}><div className={`h-full rounded-full ${c==='slate'?'bg-slate-400':'bg-emerald-500'} transition-all duration-500`} style={{width:`${Math.min(100,Math.max(0,v*100))}%`}}/></div>;
export const stat=s=>({approved:'green',paid:'green',pending:'amber',rejected:'rose'}[s]||'slate');
export const Sk=({c=''})=><div className={`rounded-2xl animate-shimmer bg-[linear-gradient(90deg,#EEF2F1_25%,#F8FAF9_50%,#EEF2F1_75%)] bg-[length:200%_100%] ${c}`}/>;
export const Sec=({i:I,t,r})=><div className="flex items-center justify-between px-1"><h2 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.11em] text-slate-500"><I size={13} className="text-emerald-600"/>{t}</h2>{r&&<span className="text-[10px] font-medium text-slate-400">{r}</span>}</div>;
export const Acc=({open})=><ChevronDown size={16} className={`text-slate-400 transition ${open?'rotate-180':''}`}/>;

/* ---------- haptics ---------- */
export const haptic=k=>{try{tg?.HapticFeedback?.notificationOccurred(k)}catch{}};

/* ---------- toasts ---------- */
const TM={success:{I:Check,bg:'bg-emerald-50 text-emerald-600 border-emerald-100',bar:'bg-emerald-500',h:'success'},warn:{I:Info,bg:'bg-slate-100 text-slate-600 border-slate-200',bar:'bg-slate-400',h:'warning'},error:{I:XCircle,bg:'bg-rose-50 text-rose-600 border-rose-100',bar:'bg-rose-500',h:'error'}};
let L=[];const subs=new Set();const push=()=>subs.forEach(s=>s(L));
export const toast=(type,title,sub)=>{const t={id:Math.random(),type,title,sub};L=[...L,t].slice(-3);push();haptic((TM[type]||TM.success).h);setTimeout(()=>{L=L.filter(x=>x.id!==t.id);push()},3200)};
export const copyText=async(text,title='Copied')=>{try{await navigator.clipboard.writeText(text);toast('success',title,'Copied to clipboard')}catch{toast('error','Copy failed','Select the text and copy manually')}};
export function Toaster(){
  const [l,setL]=useState(L);useEffect(()=>{subs.add(setL);return()=>subs.delete(setL)},[]);
  return <div className="fixed top-3 inset-x-3 max-w-md mx-auto z-[70] space-y-2 pointer-events-none">{l.map(t=>{const m=TM[t.type]||TM.success;return(
    <div key={t.id} className="animate-slide-down pointer-events-auto relative overflow-hidden rounded-2xl bg-white/95 backdrop-blur-xl border border-slate-200 shadow-pop p-3 flex items-center gap-3">
      <span className={`w-9 h-9 shrink-0 rounded-xl grid place-items-center border ${m.bg}`}><m.I size={17} strokeWidth={1.75}/></span>
      <div className="min-w-0 flex-1"><p className="text-[13px] font-semibold leading-tight text-ink">{t.title}</p>{t.sub&&<p className="text-[11px] text-slate-500 truncate mt-0.5">{t.sub}</p>}</div>
      <span className={`absolute bottom-0 left-0 h-0.5 animate-toast-bar ${m.bar}`}/></div>)})}</div>;
}

/* ---------- celebration / confirmation modal ---------- */
const csubs=new Set();
export const celebrate=o=>{csubs.forEach(s=>s(o));haptic('success')};
export function Celebrate(){
  const [c,setC]=useState(null);useEffect(()=>{csubs.add(setC);return()=>csubs.delete(setC)},[]);
  if(!c) return null;
  return <div className="fixed inset-0 z-[80] bg-slate-900/40 backdrop-blur-sm grid place-items-center p-6 animate-fade" onClick={()=>setC(null)}>
    <div className="relative overflow-hidden w-full max-w-xs rounded-3xl bg-white border border-slate-200 shadow-pop p-6 text-center animate-pop" onClick={e=>e.stopPropagation()}>
      <span className="absolute inset-x-0 top-0 h-40 bg-[radial-gradient(circle_at_50%_0%,rgba(16,185,129,.16),transparent_70%)] pointer-events-none"/>
      <div className="relative mx-auto w-16 h-16"><span className="absolute inset-0 rounded-full bg-emerald-500/20 animate-ping"/><span className="relative w-16 h-16 rounded-full bg-emerald-600 text-white grid place-items-center shadow-btn"><Check size={28} strokeWidth={2.25}/></span></div>
      <p className="relative lbl mt-5">{c.title}</p>
      <p className="relative num text-[34px] leading-tight font-bold text-ink mt-1">{c.value}</p>
      <p className="relative text-xs text-slate-500 mt-1">{c.sub}</p>
      <button onClick={()=>setC(null)} className="btn-primary relative w-full mt-6 !py-3">Continue</button></div></div>;
}

/* ---------- brand mark + splash emblem ---------- */
export const Mark=({size=28})=><span className="rounded-lg bg-emerald-600 text-white grid place-items-center shadow-btn" style={{width:size,height:size}}>
  <svg viewBox="0 0 24 24" width={size*.58} height={size*.58} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M7 5v14M17 5v14M7 12h10"/></svg></span>;
export const Coin=({size=120})=><div className="relative" style={{width:size,height:size}}>
  <svg className="absolute inset-0 animate-spin-slow" viewBox="0 0 120 120" fill="none">
    {Array.from({length:60},(_,i)=><line key={i} x1="60" y1="2" x2="60" y2={i%5===0?10:6} stroke={i%5===0?'#059669':'#CBD5E1'} strokeWidth={i%5===0?1.5:1} transform={`rotate(${i*6} 60 60)`}/>)}</svg>
  <svg className="absolute inset-0 animate-coin-pulse" viewBox="0 0 120 120" fill="none">
    <defs><radialGradient id="cm" cx=".3" cy=".25" r=".95"><stop offset="0" stopColor="#FFFFFF"/><stop offset="1" stopColor="#ECFDF5"/></radialGradient></defs>
    <circle cx="60" cy="60" r="44" fill="url(#cm)" stroke="#059669" strokeWidth="1.5"/><circle cx="60" cy="60" r="37" stroke="#A7F3D0"/>
    <path d="M48 44v32M72 44v32M48 60h24" stroke="#059669" strokeWidth="5" strokeLinecap="round"/></svg></div>;

/* ---------- themed confirm / prompt ---------- */
const asubs=new Set();
export const ask=o=>asubs.forEach(s=>s(o));
export function Prompt(){
  const [o,setO]=useState(null),[v,setV]=useState('');
  useEffect(()=>{const h=x=>{setV('');setO(x)};asubs.add(h);return()=>asubs.delete(h)},[]);
  if(!o) return null;
  const ok=()=>{const val=v;setO(null);if(!o.input||val!=='')o.onOk(val)};
  return <div className="fixed inset-0 z-[90] bg-slate-900/40 backdrop-blur-sm grid place-items-center p-6 animate-fade" onClick={()=>setO(null)}>
    <div className="card w-full max-w-xs p-5 space-y-3 animate-pop shadow-pop" onClick={e=>e.stopPropagation()}>
      <p className="font-semibold">{o.title}</p>
      {o.input&&<input autoFocus className="input num" value={v} onChange={e=>setV(e.target.value)} onKeyDown={e=>e.key==='Enter'&&ok()} placeholder="Enter value"/>}
      <div className="grid grid-cols-2 gap-2"><button onClick={()=>setO(null)} className="btn-soft">Cancel</button><button onClick={ok} className="btn-primary">Confirm</button></div></div></div>;
}
