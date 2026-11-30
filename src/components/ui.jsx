import {useEffect,useState} from 'react';import {Check,XCircle,AlertTriangle,Sparkles} from 'lucide-react';import {tg} from '../lib/tg';
const T={indigo:'bg-indigo-50 text-indigo-600',emerald:'bg-emerald-50 text-emerald-600',amber:'bg-amber-50 text-amber-600',sky:'bg-sky-50 text-sky-600',rose:'bg-rose-50 text-rose-600',slate:'bg-slate-100 text-slate-600',violet:'bg-violet-50 text-violet-600'};
const P={green:'bg-emerald-50 text-emerald-600',amber:'bg-amber-50 text-amber-600',indigo:'bg-indigo-50 text-indigo-600',slate:'bg-slate-100 text-slate-500',rose:'bg-rose-50 text-rose-600'};
const B={indigo:'from-indigo-500 to-blue-500',emerald:'from-emerald-400 to-emerald-500',amber:'from-amber-400 to-amber-500'};
export const f=n=>Number(n||0).toLocaleString(undefined,{maximumFractionDigits:2});
export const Ico=({i:I,c='indigo',s=18})=><span className={`w-9 h-9 shrink-0 rounded-xl grid place-items-center ${T[c]}`}><I size={s}/></span>;
export const Pill=({c='slate',children})=><span className={`pill ${P[c]}`}>{children}</span>;
export const Bar=({v,c='indigo'})=><div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className={`h-full rounded-full bg-gradient-to-r ${B[c]} transition-all`} style={{width:`${Math.min(100,Math.max(0,v*100))}%`}}/></div>;
export const stat=s=>({approved:'green',paid:'green',pending:'amber',rejected:'rose'}[s]||'slate');
export const Sk=({c=''})=><div className={`animate-pulse rounded-2xl bg-slate-200/70 ${c}`}/>;

// ---------- Haptics ----------
export const haptic=k=>{try{tg?.HapticFeedback?.notificationOccurred(k)}catch{}};

// ---------- Toasts ----------
const TM={success:{I:Check,bg:'bg-emerald-50 text-emerald-600',bar:'bg-emerald-500',h:'success'},warn:{I:AlertTriangle,bg:'bg-amber-50 text-amber-600',bar:'bg-amber-500',h:'warning'},error:{I:XCircle,bg:'bg-rose-50 text-rose-600',bar:'bg-rose-500',h:'error'}};
let L=[];const subs=new Set();const push=()=>subs.forEach(s=>s(L));
export const toast=(type,title,sub)=>{const t={id:Math.random(),type,title,sub};L=[...L,t].slice(-3);push();haptic((TM[type]||TM.success).h);
  setTimeout(()=>{L=L.filter(x=>x.id!==t.id);push()},3200)};
export const copyText=async(text,title='Copied')=>{try{await navigator.clipboard.writeText(text);toast('success',title,'Copied to clipboard')}catch{toast('error','Copy failed','Select the text and copy manually')}};
export function Toaster(){
  const [l,setL]=useState(L);useEffect(()=>{subs.add(setL);return()=>subs.delete(setL)},[]);
  return <div className="fixed top-3 inset-x-3 max-w-md mx-auto z-[70] space-y-2 pointer-events-none">{l.map(t=>{const m=TM[t.type]||TM.success;return(
    <div key={t.id} className="animate-slide-down pointer-events-auto relative overflow-hidden rounded-2xl bg-white/90 backdrop-blur-xl border border-slate-200 shadow-[0_12px_32px_-8px_rgba(15,23,42,.25)] p-3 flex items-center gap-3">
      <span className={`w-9 h-9 shrink-0 rounded-xl grid place-items-center ${m.bg}`}><m.I size={18}/></span>
      <div className="min-w-0 flex-1"><p className="text-sm font-extrabold leading-tight">{t.title}</p>{t.sub&&<p className="text-[11px] text-slate-500 truncate">{t.sub}</p>}</div>
      <span className={`absolute bottom-0 left-0 h-[3px] animate-toast-bar ${m.bar}`}/></div>)})}</div>;
}

// ---------- Celebration modal ----------
const csubs=new Set();
export const celebrate=o=>{csubs.forEach(s=>s(o));haptic('success')};
const CONF=Array.from({length:16},(_,i)=>({l:(i*7+3)%94,d:(i%5)*0.1,c:['bg-indigo-500','bg-amber-400','bg-emerald-400','bg-blue-400','bg-rose-400'][i%5]}));
export function Celebrate(){
  const [c,setC]=useState(null);useEffect(()=>{csubs.add(setC);return()=>csubs.delete(setC)},[]);
  if(!c) return null;
  return <div className="fixed inset-0 z-[80] bg-slate-900/50 backdrop-blur-sm grid place-items-center p-6 animate-fade" onClick={()=>setC(null)}>
    <div className="relative overflow-hidden w-full max-w-xs rounded-3xl bg-white p-6 text-center shadow-2xl animate-pop" onClick={e=>e.stopPropagation()}>
      {CONF.map((x,i)=><span key={i} className={`absolute top-0 w-2 h-2 rounded-sm animate-confetti ${x.c}`} style={{left:`${x.l}%`,animationDelay:`${x.d}s`}}/>)}
      <div className="relative mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 grid place-items-center text-white shadow-lg shadow-amber-500/30"><Sparkles size={30}/></div>
      <h2 className="relative text-lg mt-4">{c.title}</h2>
      <p className="relative num text-3xl font-bold text-indigo-600 mt-1">{c.value}</p>
      <p className="relative text-xs text-slate-500 mt-1">{c.sub}</p>
      <button onClick={()=>setC(null)} className="btn-primary relative w-full mt-5 !py-2.5 !text-sm">Awesome!</button></div></div>;
}

// ---------- HNR coin emblem (splash) ----------
export const Coin=({size=120})=><div className="relative" style={{width:size,height:size}}>
  <svg className="absolute inset-0 animate-spin-slow" viewBox="0 0 120 120"><defs><linearGradient id="rg" x1="0" x2="1"><stop offset="0" stopColor="#4F46E5"/><stop offset="1" stopColor="#F59E0B"/></linearGradient></defs>
    <circle cx="60" cy="60" r="57" fill="none" stroke="url(#rg)" strokeWidth="3" strokeDasharray="14 10" strokeLinecap="round"/></svg>
  <svg className="absolute inset-0 animate-coin-pulse" viewBox="0 0 120 120"><defs><linearGradient id="cg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6366F1"/><stop offset="1" stopColor="#2563EB"/></linearGradient></defs>
    <circle cx="60" cy="60" r="44" fill="url(#cg)"/><circle cx="60" cy="60" r="44" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="2"/>
    <circle cx="60" cy="60" r="35" fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="1.5"/>
    <path d="M46 42v36M74 42v36M46 60h28" stroke="#fff" strokeWidth="7" strokeLinecap="round"/>
    <ellipse cx="48" cy="38" rx="14" ry="6" fill="#fff" fillOpacity=".18" transform="rotate(-25 48 38)"/></svg></div>;

// ---------- Themed confirm / prompt (replaces window.confirm / window.prompt) ----------
const asubs=new Set();
export const ask=o=>asubs.forEach(s=>s(o)); // ask({title,input?:bool,onOk(value)})
export function Prompt(){
  const [o,setO]=useState(null),[v,setV]=useState('');
  useEffect(()=>{const h=x=>{setV('');setO(x)};asubs.add(h);return()=>asubs.delete(h)},[]);
  if(!o) return null;
  const ok=()=>{const val=v;setO(null);if(!o.input||val!=='')o.onOk(val)};
  return <div className="fixed inset-0 z-[90] bg-slate-900/50 backdrop-blur-sm grid place-items-center p-6 animate-fade" onClick={()=>setO(null)}>
    <div className="card w-full max-w-xs p-5 space-y-3 animate-pop" onClick={e=>e.stopPropagation()}>
      <p className="font-extrabold">{o.title}</p>
      {o.input&&<input autoFocus className="input num" value={v} onChange={e=>setV(e.target.value)} onKeyDown={e=>e.key==='Enter'&&ok()} placeholder="Enter value"/>}
      <div className="grid grid-cols-2 gap-2"><button onClick={()=>setO(null)} className="btn-soft">Cancel</button><button onClick={ok} className="btn-primary">Confirm</button></div></div></div>;
}
