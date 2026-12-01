import {useEffect,useState,useCallback} from 'react';import {Zap,Clock,Rocket,Gauge,Pickaxe,Coins,Trophy,Timer,CircleDollarSign} from 'lucide-react';
import {sb} from '../lib/supabase';import {useAds} from '../hooks/useAds.jsx';import {Ico,Pill,Bar,f,Sk,toast,celebrate} from '../components/ui.jsx';
import RoadmapCard,{CommunityMilestone} from './Roadmap.jsx';
const t2=n=>Number(n||0).toFixed(2);
const MSG={start_mining:['Mining started','Your 3-hour countdown is live'],time_boost:['Time boost applied','−30 minutes off this session'],coin_boost:['Coin boost active','+25% mining rate this session']};
const R=88,C=2*Math.PI*R;
// Precision reactor: tick ring + progress arc + metallic core button. Emerald only while mining.
function Reactor({prog,running,done,hms,onClick}){
  const on=running||done,col=running?'#10B981':'#059669',lit=Math.round(prog*72);
  return <div className="relative w-56 h-56 mx-auto">
    <svg viewBox="0 0 220 220" className="absolute inset-0 w-full h-full pointer-events-none" fill="none">
      {Array.from({length:72},(_,i)=><line key={i} x1="110" y1="3" x2="110" y2={i%6===0?13:8} transform={`rotate(${i*5} 110 110)`}
        stroke={on&&i<lit?col:'#CBD5E1'} strokeOpacity={on&&i<lit?1:i%6===0?.95:.5} strokeWidth={i%6===0?1.5:1}/>)}
      <circle cx="110" cy="110" r={R} stroke="#E2E8F0" strokeOpacity="1" strokeWidth="5"/>
      {on&&<circle cx="110" cy="110" r={R} stroke={col} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${C*prog} ${C}`} transform="rotate(-90 110 110)" style={{transition:'stroke-dasharray 1s linear'}}/>}
      {running&&<circle cx="110" cy="110" r="96" stroke={col} strokeOpacity=".35" className="animate-pulse"/>}
      <circle cx="110" cy="110" r="76" stroke="#E2E8F0" strokeOpacity=".8"/>
    </svg>
    <button disabled={running} onClick={onClick} className="absolute inset-[42px] rounded-full border border-slate-200 bg-[radial-gradient(circle_at_30%_25%,#FFFFFF,#F1F5F9_82%)] shadow-[0_12px_28px_-8px_rgba(15,23,42,0.14),0_2px_6px_-2px_rgba(15,23,42,0.06),inset_0_1px_0_#FFFFFF] flex flex-col items-center justify-center gap-1 transition active:scale-[.97] disabled:active:scale-100">
      {running?<><span className="lbl !text-emerald-500">Remaining</span><span className="num text-2xl font-bold text-ink">{hms}</span></>
       :done?<><Coins size={20} className="text-gold"/><span className="text-[11px] font-bold uppercase tracking-widest text-gold">Claim</span><span className="lbl">Reward ready</span></>
       :<><Pickaxe size={20} className="text-gold"/><span className="text-[11px] font-bold uppercase tracking-widest text-gold">Start Mining</span><span className="lbl">3h session</span></>}
    </button></div>;
}
export default function Home({onState}){
  const [s,setS]=useState(null);const [now,setNow]=useState(Date.now());const {triggerRewardedAd,AdModal}=useAds();
  const load=useCallback(async()=>{const {data,error}=await sb.rpc('get_state');if(error)toast('error','Could not load',error.message);setS(data);onState?.(data);return data},[]);
  useEffect(()=>{load();const t=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(t)},[load]);
  const act=(fn,ad)=>()=>triggerRewardedAd(ad,async()=>{
    const {error}=await sb.rpc(fn);
    if(error){/not ready/i.test(error.message)?toast('warn','Not ready yet','Your session is still finishing…'):toast('error','Action failed',error.message);return load()}
    const d=await load();
    if(fn==='claim_mining')celebrate({title:'Reward claimed',value:'+'+t2(d?.session?.reward)+' HNR',sub:'Points added to your balance'});
    else toast('success',...MSG[fn]);
  });
  if(!s) return <div className="p-4 space-y-3"><Sk c="h-32"/><Sk c="h-72"/><div className="grid grid-cols-2 gap-3"><Sk c="h-32"/><Sk c="h-32"/><Sk c="h-32"/><Sk c="h-32"/></div></div>;
  const ses=s.session&&s.session.id?s.session:null;
  const st=ses?new Date(ses.started_at).getTime():0,en=ses?new Date(ses.ends_at).getTime():0;
  const open=!!ses&&!ses.claimed,running=open&&now<en,done=open&&now>=en;
  const prog=running?Math.min(1,Math.max(0,(now-st)/(en-st))):done?1:0;
  const rate=s.rate*(1+s.machine_boost/100)*(1+(open?ses.boost_pct:0)/100);
  const left=running?Math.max(0,Math.floor((en-now)/1000)):0;
  const hms=`${String(Math.floor(left/3600)).padStart(2,'0')}:${String(Math.floor(left%3600/60)).padStart(2,'0')}:${String(left%60).padStart(2,'0')}`;
  const onCore=running?undefined:done?act('claim_mining','claim'):act('start_mining','start');
  const mined=rate*3*prog;
  return <div className="p-4 space-y-3">{AdModal}
    <div className="card relative overflow-hidden p-4">
      <span className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent"/>
      <div className="flex items-center justify-between"><p className="lbl">HNR Points</p>
        <span className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-100/90 border border-slate-200/80 text-[11px] num text-slate-700"><CircleDollarSign size={13} className="text-muted"/>{f(s.usdt)} USDT</span></div>
      <p className="num text-4xl font-bold mt-2 text-ink">{f(s.points)}</p>
      <div className="mt-4"><div className="flex justify-between lbl mb-1.5"><span>Halving {s.stage}/10</span><span>{Math.round(s.stage_progress*100)}% to next</span></div><Bar v={s.stage_progress} c="indigo"/></div>
    </div>
    <div className="card py-5 flex flex-col items-center gap-3">
      <Reactor prog={prog} running={running} done={done} hms={hms} onClick={onCore}/>
      <span className={`pill num ${running?'bg-emerald-50 text-emerald-600':'bg-slate-100/90 text-slate-500'}`}><Zap size={11}/>{t2(rate)} pts/hr</span>
    </div>
    <div className="grid grid-cols-2 gap-3">
      <div className="card p-3 space-y-2"><div className="flex justify-between items-start"><Ico i={Gauge} c="indigo"/><Pill c={running?'green':'slate'}>{running?'Live':'Idle'}</Pill></div>
        <p className="lbl">Hash Rate</p><p className="num text-lg font-bold">{t2(rate)}<span className="text-[10px] text-muted font-normal"> /hr</span></p>
        <p className="text-[10px] text-muted">Base {f(s.rate)} · Machines +{s.machine_boost}%</p></div>
      <div className="card p-3 space-y-2"><div className="flex justify-between items-start"><Ico i={Coins} c={running?'emerald':'indigo'}/><Pill c={done?'amber':running?'green':'slate'}>{done?'Ready':running?'Mining':'Idle'}</Pill></div>
        <p className="lbl">Session Mined</p><p className="num text-lg font-bold">{t2(open?mined:0)}</p>
        <button disabled={!done} onClick={act('claim_mining','claim')} className="btn-primary w-full">Claim</button></div>
      <div className="card p-3 space-y-2"><div className="flex justify-between items-start"><Ico i={Clock} c="slate"/><Pill c="slate">{open?ses.time_boosts:0}/2</Pill></div>
        <p className="lbl">Time Boost</p><p className="text-sm font-semibold">−30 minutes</p>
        <button disabled={!running||ses.time_boosts>=2} onClick={act('time_boost','time_boost')} className="btn-soft w-full">Watch Ad</button></div>
      <div className="card p-3 space-y-2"><div className="flex justify-between items-start"><Ico i={Rocket} c="indigo"/><Pill c={open&&ses.boost_pct>0?'green':'slate'}>{open&&ses.boost_pct>0?'Active':'Off'}</Pill></div>
        <p className="lbl">Coin Boost</p><p className="text-sm font-semibold">+25% rate</p>
        <button disabled={!running||ses.boost_pct>0} onClick={act('coin_boost','coin_boost')} className="btn-amber w-full">{running&&ses.boost_pct>0?'Boosted':'Watch Ad'}</button></div>
    </div>
    <CommunityMilestone/>
    <RoadmapCard/>
    <div className="card p-3 grid grid-cols-3 divide-x divide-slate-100 text-center">
      {[[Coins,'500,000','HNR Pool'],[Trophy,'20,000','Top Eligible'],[Timer,'3h','Session']].map(([I,v,l])=><div key={l} className="px-1"><I size={15} className="mx-auto text-gold mb-1"/><p className="num text-sm font-bold">{v}</p><p className="lbl">{l}</p></div>)}</div>
  </div>;
}
