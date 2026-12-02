import {useEffect,useRef,useState} from 'react';import {Check,XCircle,Info,Sparkles,ChevronDown} from 'lucide-react';import {tg} from '../lib/tg';import {sfx} from '../lib/sound.js';import {useStats} from '../lib/stats.js';
/* ---------- color system ---------- */
const GT={emerald:['bg-g-emerald','shadow-glow-emerald'],violet:['bg-g-violet','shadow-glow-violet'],sky:['bg-g-sky','shadow-glow-sky'],amber:['bg-g-amber','shadow-glow-amber'],rose:['bg-g-rose','shadow-glow-rose'],blue:['bg-g-blue','shadow-glow-blue']};
const AL={indigo:'violet',green:'emerald',teal:'emerald',orange:'amber',pink:'rose'};
const PT={green:'bg-emerald-50 text-emerald-700 border-emerald-200',violet:'bg-violet-50 text-violet-700 border-violet-200',sky:'bg-sky-50 text-sky-700 border-sky-200',amber:'bg-amber-50 text-amber-700 border-amber-200',rose:'bg-rose-50 text-rose-600 border-rose-200',blue:'bg-blue-50 text-blue-700 border-blue-200',slate:'bg-slate-100 text-slate-600 border-slate-200'};
const BG={emerald:'from-emerald-400 to-teal-500',violet:'from-violet-400 to-indigo-500',sky:'from-sky-400 to-blue-500',amber:'from-amber-400 to-orange-500',rose:'from-rose-400 to-pink-500',slate:'from-slate-300 to-slate-400'};
const TX={emerald:'text-emerald-600',violet:'text-violet-600',sky:'text-sky-600',amber:'text-amber-600',rose:'text-rose-500',blue:'text-blue-600'};
export const f=n=>Number(n||0).toLocaleString(undefined,{maximumFractionDigits:2});
export const Ico=({i:I,c='emerald',s=18})=>{const k=AL[c]||c,g=GT[k];
  return g?<span className={`w-9 h-9 shrink-0 rounded-xl grid place-items-center text-white ${g[0]} ${g[1]}`}><I size={s} strokeWidth={1.75}/></span>
    :<span className="w-9 h-9 shrink-0 rounded-xl grid place-items-center bg-slate-100 text-slate-600 border border-slate-200"><I size={s} strokeWidth={1.75}/></span>};
export const Pill=({c='slate',children})=><span className={`pill border ${PT[AL[c]||c]||PT.slate}`}>{children}</span>;
export const Dot=({on,c='bg-emerald-500'})=><span className={`w-1.5 h-1.5 rounded-full ${on?c+' animate-pulse':'bg-slate-300'}`}/>;
export const Bar=({v,c='emerald',h='h-1.5'})=><div className={`${h} rounded-full bg-slate-100 overflow-hidden`}><div className={`h-full rounded-full bg-gradient-to-r ${BG[AL[c]||c]||BG.emerald} transition-all duration-700`} style={{width:`${Math.min(100,Math.max(0,v*100))}%`}}/></div>;
export const stat=s=>({approved:'green',paid:'green',pending:'amber',rejected:'rose'}[s]||'slate');
export const Sk=({c=''})=><div className={`rounded-2xl animate-shimmer bg-[linear-gradient(90deg,#E9EEF8_25%,#F6F8FD_50%,#E9EEF8_75%)] bg-[length:200%_100%] ${c}`}/>;
export const Sec=({i:I,t,r,c='emerald'})=><div className="flex items-center justify-between px-1"><h2 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.11em] text-slate-500 !font-sans"><I size={13} className={TX[AL[c]||c]||TX.emerald}/>{t}</h2>{r&&<span className="text-[10px] font-medium text-slate-400">{r}</span>}</div>;
export const Acc=({open})=><ChevronDown size={16} className={`text-slate-400 transition ${open?'rotate-180':''}`}/>;
export const Switch=({v,on,c='emerald'})=><button type="button" role="switch" aria-checked={v} onClick={()=>on(!v)} className={`w-11 h-6 rounded-full p-0.5 transition ${v?(BG[c]?'bg-gradient-to-r '+BG[c]:'bg-emerald-500'):'bg-slate-300'}`}><span className={`block w-5 h-5 rounded-full bg-white shadow transition ${v?'translate-x-5':''}`}/></button>;
export function useCountUp(v,ms=800){
  const [x,setX]=useState(Number(v)||0),from=useRef(Number(v)||0);
  useEffect(()=>{const a=from.current,b=Number(v)||0;if(a===b){setX(b);return}let raf,t0;
    const step=t=>{if(t0===undefined)t0=t;const p=Math.min(1,(t-t0)/ms),e=1-Math.pow(1-p,3);setX(a+(b-a)*e);if(p<1)raf=requestAnimationFrame(step);else from.current=b};
    raf=requestAnimationFrame(step);return()=>cancelAnimationFrame(raf)},[v,ms]);
  return x;
}
/* ---------- ambient background + live ticker ---------- */
export const Aurora=()=><div aria-hidden className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
  <span className="absolute -top-40 -left-32 w-[480px] h-[480px] rounded-full animate-blob bg-[radial-gradient(circle,rgba(16,185,129,.24),transparent_65%)]"/>
  <span className="absolute top-1/3 -right-44 w-[460px] h-[460px] rounded-full animate-blob-b bg-[radial-gradient(circle,rgba(139,92,246,.22),transparent_65%)]"/>
  <span className="absolute -bottom-44 left-1/4 w-[520px] h-[520px] rounded-full animate-blob bg-[radial-gradient(circle,rgba(14,165,233,.2),transparent_65%)]"/>
  <span className="absolute top-2/3 -left-40 w-[360px] h-[360px] rounded-full animate-blob-b bg-[radial-gradient(circle,rgba(244,63,94,.12),transparent_65%)]"/></div>;
export function Ticker(){
  const st=useStats();
  const it=[['bg-emerald-500','Reward pool','500,000 HNR'],['bg-violet-500','Top eligible','20,000'],['bg-sky-500','Verified miners',st?f(st.verified_miners):'—'],['bg-amber-500','Registered',st?f(st.total_users):'—'],['bg-rose-500','Airdrop','Q1 2027']];
  const row=k=>it.map(([c,l,v],i)=><span key={k+i} className="flex items-center gap-1.5 px-4 text-[10px] font-medium text-slate-500 whitespace-nowrap"><span className={`w-1.5 h-1.5 rounded-full ${c}`}/>{l}<b className="num font-semibold text-ink">{v}</b></span>);
  return <div className="overflow-hidden py-1.5 [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]"><div className="flex w-max animate-marquee">{row('a')}{row('b')}{row('c')}{row('d')}</div></div>;
}
/* ---------- haptics ---------- */
export const haptic=k=>{try{tg?.HapticFeedback?.notificationOccurred(k)}catch{}};
/* ---------- toasts ---------- */
const TM={success:{I:Check,bg:'bg-g-emerald shadow-glow-emerald',bar:'bg-gradient-to-r from-emerald-400 to-teal-500',h:'success',s:'success'},warn:{I:Info,bg:'bg-g-sky shadow-glow-sky',bar:'bg-gradient-to-r from-sky-400 to-blue-500',h:'warning',s:'tick'},error:{I:XCircle,bg:'bg-g-rose shadow-glow-rose',bar:'bg-gradient-to-r from-rose-400 to-pink-500',h:'error',s:'error'}};
let L=[];const subs=new Set();const push=()=>subs.forEach(s=>s(L));
export const toast=(type,title,sub,opts)=>{const m=TM[type]||TM.success,t={id:Math.random(),type,title,sub};L=[...L,t].slice(-3);push();haptic(m.h);if(!opts?.quiet)sfx[m.s]?.();setTimeout(()=>{L=L.filter(x=>x.id!==t.id);push()},3200)};
export const copyText=async(text,title='Copied')=>{try{await navigator.clipboard.writeText(text);toast('success',title,'Copied to clipboard')}catch{toast('error','Copy failed','Select the text and copy manually')}};
export function Toaster(){
  const [l,setL]=useState(L);useEffect(()=>{subs.add(setL);return()=>subs.delete(setL)},[]);
  return <div className="fixed top-3 inset-x-3 max-w-md mx-auto z-[70] space-y-2 pointer-events-none">{l.map(t=>{const m=TM[t.type]||TM.success;return(
    <div key={t.id} className="animate-slide-down pointer-events-auto relative overflow-hidden rounded-2xl bg-white/95 backdrop-blur-xl border border-slate-200 shadow-pop p-3 flex items-center gap-3">
      <span className={`w-9 h-9 shrink-0 rounded-xl grid place-items-center text-white ${m.bg}`}><m.I size={17} strokeWidth={2}/></span>
      <div className="min-w-0 flex-1"><p className="text-[13px] font-semibold leading-tight text-ink">{t.title}</p>{t.sub&&<p className="text-[11px] text-slate-500 truncate mt-0.5">{t.sub}</p>}</div>
      <span className={`absolute bottom-0 left-0 h-[3px] animate-toast-bar ${m.bar}`}/></div>)})}</div>;
}
/* ---------- celebration modal with confetti ---------- */
const csubs=new Set();
export const celebrate=o=>{csubs.forEach(s=>s(o));haptic('success');sfx.win()};
const COL=['bg-emerald-400','bg-violet-400','bg-sky-400','bg-amber-400','bg-rose-400','bg-teal-400','bg-orange-400'];
const CONF=Array.from({length:38},(_,i)=>({l:(i*27+5)%100,dx:((i%9)-4)*20,d:(i%10)*.07,c:COL[i%7],w:i%3?6:9,r:i%2}));
export function Celebrate(){
  const [c,setC]=useState(null);useEffect(()=>{csubs.add(setC);return()=>csubs.delete(setC)},[]);
  if(!c) return null;
  return <div className="fixed inset-0 z-[80] bg-slate-900/[0.45] backdrop-blur-sm grid place-items-center p-6 animate-fade" onClick={()=>setC(null)}>
    <div className="relative overflow-hidden w-full max-w-xs rounded-3xl bg-white border border-slate-200 shadow-pop p-6 text-center animate-pop" onClick={e=>e.stopPropagation()}>
      <span className="absolute inset-x-0 top-0 h-44 bg-[radial-gradient(circle_at_50%_0%,rgba(139,92,246,.2),rgba(16,185,129,.1)_45%,transparent_72%)] pointer-events-none"/>
      <div className="absolute inset-0 overflow-hidden pointer-events-none">{CONF.map((x,i)=><span key={i} className={`absolute top-0 animate-confetti ${x.c} ${x.r?'rounded-full':'rounded-[2px]'}`} style={{left:`${x.l}%`,width:x.w,height:x.w,'--dx':`${x.dx}px`,animationDelay:`${x.d}s`}}/>)}</div>
      <div className="relative mx-auto w-20 h-20 grid place-items-center"><span className="absolute inset-0 rounded-full bg-amber-400/30 animate-ring"/><span className="absolute inset-0 rounded-full bg-violet-400/20 animate-ring [animation-delay:.6s]"/>
        <span className="relative w-16 h-16 rounded-2xl rotate-6 bg-g-amber text-white grid place-items-center shadow-glow-amber animate-float"><Sparkles size={28} strokeWidth={2}/></span></div>
      <p className="relative lbl mt-5">{c.title}</p>
      <p className="relative font-display text-[34px] leading-tight font-extrabold mt-1 bg-g-hero-violet gtext">{c.value}</p>
      <p className="relative text-xs text-slate-500 mt-1">{c.sub}</p>
      <button onClick={()=>setC(null)} className="btn-violet relative w-full mt-6 !py-3">Awesome</button></div></div>;
}
/* ---------- brand mark + splash emblem ---------- */
export const Mark=({size=28})=><span className="relative overflow-hidden rounded-lg bg-g-hero text-white grid place-items-center shadow-glow-emerald" style={{width:size,height:size}}>
  <svg viewBox="0 0 24 24" width={size*.58} height={size*.58} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M7 5v14M17 5v14M7 12h10"/></svg><span className="absolute inset-y-0 w-1/2 bg-g-shine animate-sweep"/></span>;
export const Coin=({size=120})=><div className="relative animate-float" style={{width:size,height:size}}>
  <span className="absolute inset-0 rounded-full bg-emerald-400/25 animate-ring"/><span className="absolute inset-0 rounded-full bg-violet-400/20 animate-ring [animation-delay:.9s]"/>
  <svg className="absolute inset-0 animate-orbit-slow" viewBox="0 0 120 120" fill="none">
    {Array.from({length:60},(_,i)=><line key={i} x1="60" y1="2" x2="60" y2={i%5===0?11:6} stroke={`hsl(${150+i*2} 80% 48%)`} strokeWidth={i%5===0?1.6:1} strokeOpacity={i%5===0?1:.55} transform={`rotate(${i*6} 60 60)`}/>)}</svg>
  <svg className="absolute inset-0" viewBox="0 0 120 120" fill="none">
    <defs><linearGradient id="cg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#34D399"/><stop offset=".55" stopColor="#0D9488"/><stop offset="1" stopColor="#7C3AED"/></linearGradient></defs>
    <circle cx="60" cy="60" r="43" fill="url(#cg)"/><circle cx="60" cy="60" r="43" stroke="#fff" strokeOpacity=".45" strokeWidth="1.5"/><circle cx="60" cy="60" r="35" stroke="#fff" strokeOpacity=".3"/>
    <path d="M48 44v32M72 44v32M48 60h24" stroke="#fff" strokeWidth="5.5" strokeLinecap="round"/><ellipse cx="46" cy="40" rx="15" ry="6" fill="#fff" fillOpacity=".22" transform="rotate(-28 46 40)"/></svg></div>;
/* ---------- themed confirm / prompt ---------- */
const asubs=new Set();
export const ask=o=>asubs.forEach(s=>s(o));
export function Prompt(){
  const [o,setO]=useState(null),[v,setV]=useState('');
  useEffect(()=>{const h=x=>{setV('');setO(x)};asubs.add(h);return()=>asubs.delete(h)},[]);
  if(!o) return null;
  const ok=()=>{const val=v;setO(null);if(!o.input||val!=='')o.onOk(val)};
  return <div className="fixed inset-0 z-[90] bg-slate-900/[0.45] backdrop-blur-sm grid place-items-center p-6 animate-fade" onClick={()=>setO(null)}>
    <div className="card w-full max-w-xs p-5 space-y-3 animate-pop shadow-pop" onClick={e=>e.stopPropagation()}>
      <p className="font-semibold">{o.title}</p>
      {o.input&&<input autoFocus className="input num" value={v} onChange={e=>setV(e.target.value)} onKeyDown={e=>e.key==='Enter'&&ok()} placeholder="Enter value"/>}
      <div className="grid grid-cols-2 gap-2"><button onClick={()=>setO(null)} className="btn-soft">Cancel</button><button onClick={ok} className="btn-violet">Confirm</button></div></div></div>;
}
