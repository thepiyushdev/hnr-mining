import {useEffect,useState} from 'react';import {Check,XCircle,AlertTriangle,CheckCircle2} from 'lucide-react';import {tg} from '../lib/tg';
const T={indigo:'bg-indigo-50 text-indigo-600',emerald:'bg-emerald-50 text-emerald-600',amber:'bg-emerald-50 text-emerald-600',sky:'bg-sky-50 text-sky-600',rose:'bg-rose-50 text-rose-600',slate:'bg-slate-100/90 text-slate-600',violet:'bg-violet-50 text-violet-600'};
const P={green:'bg-emerald-50 text-emerald-600',amber:'bg-emerald-50 text-emerald-600',indigo:'bg-emerald-50 text-emerald-600',slate:'bg-slate-100/90 text-slate-500',rose:'bg-rose-50 text-rose-600'};
const B={indigo:'bg-gold',emerald:'bg-emerald-500',amber:'bg-gold'};
export const f=n=>Number(n||0).toLocaleString(undefined,{maximumFractionDigits:2});
export const Ico=({i:I,c='indigo',s=18})=><span className={`w-9 h-9 shrink-0 rounded-xl grid place-items-center border border-slate-200/80 ${T[c]}`}><I size={s} strokeWidth={1.75}/></span>;
export const Pill=({c='slate',children})=><span className={`pill ${P[c]}`}>{children}</span>;
export const Bar=({v,c='indigo'})=><div className="h-1.5 rounded-full bg-slate-100/90 overflow-hidden"><div className={`h-full rounded-full ${B[c]} transition-all duration-500`} style={{width:`${Math.min(100,Math.max(0,v*100))}%`}}/></div>;
export const stat=s=>({approved:'green',paid:'green',pending:'amber',rejected:'rose'}[s]||'slate');
export const Sk=({c=''})=><div className={`animate-pulse rounded-2xl bg-slate-100/90 ${c}`}/>;

// ---------- Haptics ----------
export const haptic=k=>{try{tg?.HapticFeedback?.notificationOccurred(k)}catch{}};

// ---------- Toasts ----------
const TM={success:{I:Check,bg:'bg-emerald-50 text-emerald-600',bar:'bg-emerald-500',h:'success'},warn:{I:AlertTriangle,bg:'bg-emerald-50 text-emerald-600',bar:'bg-gold',h:'warning'},error:{I:XCircle,bg:'bg-rose-50 text-rose-600',bar:'bg-rose-500',h:'error'}};
let L=[];const subs=new Set();const push=()=>subs.forEach(s=>s(L));
export const toast=(type,title,sub)=>{const t={id:Math.random(),type,title,sub};L=[...L,t].slice(-3);push();haptic((TM[type]||TM.success).h);
  setTimeout(()=>{L=L.filter(x=>x.id!==t.id);push()},3200)};
export const copyText=async(text,title='Copied')=>{try{await navigator.clipboard.writeText(text);toast('success',title,'Copied to clipboard')}catch{toast('error','Copy failed','Select the text and copy manually')}};
export function Toaster(){
  const [l,setL]=useState(L);useEffect(()=>{subs.add(setL);return()=>subs.delete(setL)},[]);
  return <div className="fixed top-3 inset-x-3 max-w-md mx-auto z-[70] space-y-2 pointer-events-none">{l.map(t=>{const m=TM[t.type]||TM.success;return(
    <div key={t.id} className="animate-slide-down pointer-events-auto relative overflow-hidden rounded-xl bg-white/95 shadow-lg backdrop-blur-xl border border-slate-200/80 p-3 flex items-center gap-3">
      <span className={`w-8 h-8 shrink-0 rounded-lg grid place-items-center border border-slate-200/80 ${m.bg}`}><m.I size={16} strokeWidth={1.75}/></span>
      <div className="min-w-0 flex-1"><p className="text-[13px] font-semibold leading-tight">{t.title}</p>{t.sub&&<p className="text-[11px] text-muted truncate">{t.sub}</p>}</div>
      <span className={`absolute bottom-0 left-0 h-px animate-toast-bar ${m.bar}`}/></div>)})}</div>;
}

// ---------- Celebration modal ----------
const csubs=new Set();
export const celebrate=o=>{csubs.forEach(s=>s(o));haptic('success')};
export function Celebrate(){
  const [c,setC]=useState(null);useEffect(()=>{csubs.add(setC);return()=>csubs.delete(setC)},[]);
  if(!c) return null;
  return <div className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm grid place-items-center p-6 animate-fade" onClick={()=>setC(null)}>
    <div className="relative overflow-hidden w-full max-w-xs rounded-2xl bg-surface border border-slate-200/80 p-6 text-center animate-pop" onClick={e=>e.stopPropagation()}>
      <span className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold to-transparent"/>
      <div className="mx-auto w-14 h-14 rounded-2xl border border-gold/30 bg-emerald-50 text-gold grid place-items-center"><CheckCircle2 size={26} strokeWidth={1.75}/></div>
      <p className="lbl mt-4">{c.title}</p>
      <p className="num text-3xl font-bold text-ink mt-1">{c.value}</p>
      <p className="text-xs text-muted mt-1">{c.sub}</p>
      <button onClick={()=>setC(null)} className="btn-primary w-full mt-5 !py-3">Continue</button></div></div>;
}

// ---------- HNR emblem (splash): precision coin, slow tick ring ----------
export const Coin=({size=120})=><div className="relative" style={{width:size,height:size}}>
  <svg className="absolute inset-0 animate-spin-slow" viewBox="0 0 120 120" fill="none">
    {Array.from({length:60},(_,i)=><line key={i} x1="60" y1="2" x2="60" y2={i%5===0?10:6} stroke={i%5===0?'#059669':'#94A3B8'} strokeOpacity={i%5===0?.95:.45} strokeWidth="1" transform={`rotate(${i*6} 60 60)`}/>)}</svg>
  <svg className="absolute inset-0 animate-coin-pulse" viewBox="0 0 120 120" fill="none">
    <defs><radialGradient id="cm" cx=".3" cy=".25" r=".9"><stop offset="0" stopColor="#FFFFFF"/><stop offset="1" stopColor="#ECFDF5"/></radialGradient></defs>
    <circle cx="60" cy="60" r="44" fill="url(#cm)" stroke="#059669" strokeOpacity=".7" strokeWidth="1.5"/>
    <circle cx="60" cy="60" r="37" stroke="#fff" strokeOpacity=".08"/>
    <path d="M48 44v32M72 44v32M48 60h24" stroke="#059669" strokeWidth="5" strokeLinecap="round"/></svg></div>;

// ---------- Themed confirm / prompt ----------
const asubs=new Set();
export const ask=o=>asubs.forEach(s=>s(o));
export function Prompt(){
  const [o,setO]=useState(null),[v,setV]=useState('');
  useEffect(()=>{const h=x=>{setV('');setO(x)};asubs.add(h);return()=>asubs.delete(h)},[]);
  if(!o) return null;
  const ok=()=>{const val=v;setO(null);if(!o.input||val!=='')o.onOk(val)};
  return <div className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-sm grid place-items-center p-6 animate-fade" onClick={()=>setO(null)}>
    <div className="card w-full max-w-xs p-5 space-y-3 animate-pop" onClick={e=>e.stopPropagation()}>
      <p className="font-semibold">{o.title}</p>
      {o.input&&<input autoFocus className="input num" value={v} onChange={e=>setV(e.target.value)} onKeyDown={e=>e.key==='Enter'&&ok()} placeholder="Enter value"/>}
      <div className="grid grid-cols-2 gap-2"><button onClick={()=>setO(null)} className="btn-soft">Cancel</button><button onClick={ok} className="btn-primary">Confirm</button></div></div></div>;
}
