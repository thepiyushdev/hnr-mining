import {useEffect,useState,useCallback} from 'react';import {Package,Play,Check,Gift} from 'lucide-react';import '../engage.css';
import {sb} from '../lib/supabase';import {Sk,Pill,Bar,toast,celebrate} from './ui.jsx';import {missingRpc} from '../lib/engage.js';
/* Daily Ad Chest: 5 rewarded ads -> bonus HNR. Server enforces 5/day + cooldown (see engagement_rpcs.sql). Hides itself if RPCs are missing. */
export default function AdChest({ad,onDone}){
  const [c,setC]=useState(null),[hide,setHide]=useState(false),[busy,setBusy]=useState(false);
  const load=useCallback(async()=>{const {data,error}=await sb.rpc('get_ad_chest');if(error){if(missingRpc(error))setHide(true);return}setC(data)},[]);
  useEffect(()=>{load()},[load]);
  if(hide) return null;
  if(!c) return <Sk c="h-40"/>;
  const goal=c.goal||5,full=c.ads>=goal;
  const watch=()=>{if(busy||full||c.opened)return;ad('task',async()=>{
    setBusy(true);const {data,error}=await sb.rpc('ad_chest_progress');setBusy(false);
    if(error)return toast('error','Ad Chest',error.message);
    setC(x=>({...x,ads:data.ads}));
    data.ads>=goal?toast('success','Chest unlocked','Tap to open your bonus'):toast('success','Ad counted',`${data.ads}/${goal} toward your chest`)})};
  const open=async()=>{if(busy)return;setBusy(true);const {data,error}=await sb.rpc('open_ad_chest');setBusy(false);
    if(error)return toast('error','Ad Chest',error.message);
    setC(x=>({...x,opened:true}));celebrate({title:'Chest opened',value:`+${data.reward} HNR`,sub:'Daily Ad Chest bonus'});onDone?.()};
  return <div className="card p-4 space-y-3.5 overflow-hidden">
    <div className="flex items-center gap-3">
      <span className={`w-11 h-11 rounded-2xl grid place-items-center text-white ${c.opened?'bg-slate-300':'bg-g-amber shadow-glow-amber'} ${full&&!c.opened?'hnr-shake':''}`}><Package size={21}/></span>
      <div className="flex-1 min-w-0"><p className="font-semibold text-sm leading-tight">Daily Ad Chest</p><p className="text-[11px] text-slate-500 mt-0.5">Watch {goal} ads to unlock <b className="num text-amber-600">+{c.reward} HNR</b></p></div>
      <Pill c={c.opened?'green':'amber'}><span className="num">{Math.min(c.ads,goal)}/{goal}</span></Pill></div>
    <div className="flex items-center gap-1.5">{Array.from({length:goal},(_,i)=><span key={i} className={`hnr-pip flex-1 h-7 rounded-lg grid place-items-center ${i<c.ads?'bg-g-amber text-white shadow-glow-amber scale-100':'bg-slate-100 text-slate-300 scale-95'}`}>{i<c.ads?<Check size={13} strokeWidth={2.75}/>:<span className="num text-[10px] font-bold">{i+1}</span>}</span>)}</div>
    {c.opened?<div className="inset py-2.5 text-center text-xs font-semibold text-emerald-700 flex items-center justify-center gap-1.5"><Check size={13}/>Chest opened · resets 00:00 UTC</div>
     :full?<button onClick={open} disabled={busy} className="btn-amber w-full !py-3"><Gift size={15}/>Open chest</button>
     :<button onClick={watch} disabled={busy} className="btn-violet w-full !py-3"><Play size={14}/>Watch ad · {c.ads}/{goal}</button>}
  </div>;
}
