import {useEffect,useRef,useState,useCallback} from 'react';import {Disc3,X,Play,ChevronRight} from 'lucide-react';import '../engage.css';
import {sb} from '../lib/supabase';import {Sk,Pill,toast,celebrate} from './ui.jsx';import {sfx} from '../lib/sound.js';import {missingRpc,buzz} from '../lib/engage.js';
/* Segment order MUST match PRIZES in spin_wheel() (engagement_rpcs.sql). */
const PRIZES=[25,50,75,100,150,200,300,500],COLORS=['#10B981','#8B5CF6','#0EA5E9','#F59E0B','#F43F5E','#14B8A6','#6366F1','#F97316'];
const CONIC=`conic-gradient(from 0deg,${COLORS.map((c,i)=>`${c} ${i*45}deg ${(i+1)*45}deg`).join(',')})`;
const Wheel=({rot,spinning,size=256})=><div className="relative mx-auto" style={{width:size,height:size}}>
  <div className="absolute inset-0 rounded-full border-[6px] border-white shadow-pop overflow-hidden" style={{background:CONIC,transform:`rotate(${rot}deg)`,transition:spinning?'transform 4.4s cubic-bezier(.12,.72,.08,1)':'none'}}>
    {PRIZES.map((p,i)=><span key={i} className="absolute num font-bold text-white text-[14px]" style={{left:'50%',top:'50%',width:44,height:20,marginLeft:-22,marginTop:-10,textAlign:'center',textShadow:'0 1px 2px rgba(0,0,0,.35)',transform:`rotate(${i*45+22.5}deg) translateY(-${size*.36}px)`}}>{p}</span>)}</div>
  <div className="absolute left-1/2 top-1/2 -mt-6 -ml-6 w-12 h-12 rounded-full bg-white shadow-card grid place-items-center border border-slate-200"><Disc3 size={20} className="text-violet-500"/></div>
  <div className="absolute left-1/2 -top-2 -ml-3 w-6 h-7 bg-slate-900 [clip-path:polygon(50%_100%,0_0,100%_0)] drop-shadow"/></div>;
export default function LuckySpin({ad,onDone}){
  const [st,setSt]=useState(null),[hide,setHide]=useState(false),[open,setOpen]=useState(false),[rot,setRot]=useState(0),[spinning,setSpinning]=useState(false);
  const timers=useRef([]);useEffect(()=>()=>timers.current.forEach(clearTimeout),[]);
  const load=useCallback(async()=>{const {data,error}=await sb.rpc('get_spin_status');if(error){if(missingRpc(error))setHide(true);return}setSt(data)},[]);
  useEffect(()=>{load()},[load]);
  if(hide) return null;
  if(!st) return <Sk c="h-24"/>;
  const left=Math.max(0,st.max-st.used);
  const spin=()=>{if(spinning||left<=0)return;ad('task',async()=>{
    setSpinning(true);const {data,error}=await sb.rpc('spin_wheel');
    if(error){setSpinning(false);return toast('error','Lucky Spin',error.message)}
    let idx=Number.isInteger(data.idx)?data.idx:PRIZES.indexOf(data.prize);if(idx<0)idx=0;
    const jit=(Math.random()-.5)*26,target=((360-(idx*45+22.5)+jit)%360+360)%360;
    setRot(r=>r+360*5+((target-(r%360))%360+360)%360);
    const N=26;for(let k=1;k<=N;k++)timers.current.push(setTimeout(()=>{sfx.tick();if(k%3===0)buzz('light')},4400*(1-Math.pow(1-k/N,2.3))));
    timers.current.push(setTimeout(()=>{setSpinning(false);setSt(s=>({...s,used:data.used}));
      celebrate({title:'Lucky Spin',value:`+${data.prize} HNR`,sub:data.used>=st.max?'All spins used — back tomorrow':`${st.max-data.used} spin${st.max-data.used===1?'':'s'} left today`});onDone?.()},4550));
  })};
  return <>
    <button onClick={()=>setOpen(true)} className="card w-full p-4 flex items-center gap-3.5 text-left active:scale-[.98] transition overflow-hidden">
      <span className="w-11 h-11 rounded-full border-2 border-white shadow-card animate-orbit-slow shrink-0" style={{background:CONIC}}/>
      <div className="flex-1 min-w-0"><p className="font-semibold text-sm leading-tight">Daily Lucky Spin</p><p className="text-[11px] text-slate-500 mt-0.5">Win up to <b className="num text-orange-500">500 HNR</b> · {st.max} spins a day</p></div>
      <Pill c={left>0?'violet':'slate'}><span className="num">{left}/{st.max}</span> left</Pill><ChevronRight size={16} className="text-slate-300"/></button>
    {open&&<div className="fixed inset-0 z-[65] bg-slate-900/50 backdrop-blur-sm grid place-items-center p-5 animate-fade" onClick={()=>!spinning&&setOpen(false)}>
      <div className="hnr-sheet card w-full max-w-sm p-5 pt-6 space-y-5 shadow-pop" onClick={e=>e.stopPropagation()}>
        <div className="flex items-center justify-between"><div><p className="lbl">Daily Lucky Spin</p><p className="font-display text-lg font-bold leading-tight">Spin to win HNR</p></div>
          <button disabled={spinning} onClick={()=>setOpen(false)} aria-label="Close" className="btn-soft !p-2"><X size={16}/></button></div>
        <Wheel rot={rot} spinning={spinning}/>
        <div className="flex items-center justify-center gap-2"><Pill c={left>0?'violet':'slate'}><span className="num">{left}</span> of {st.max} spins left</Pill></div>
        <button onClick={spin} disabled={spinning||left<=0} className="btn-violet w-full !py-3.5 !text-[15px]"><Play size={15}/>{spinning?'Spinning…':left>0?'Watch ad & spin':'Come back tomorrow'}</button></div></div>}
  </>;
}
