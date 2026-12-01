import {useEffect,useState,useCallback} from 'react';import {Zap,Clock,Rocket,Gauge,Pickaxe,Coins,Trophy,Timer,CircleDollarSign,Check} from 'lucide-react';
import {sb} from '../lib/supabase';import {useAds} from '../hooks/useAds.jsx';import {Ico,Pill,Dot,Bar,f,Sk,toast,celebrate} from '../components/ui.jsx';
import RoadmapCard,{CommunityMilestone} from './Roadmap.jsx';
const t2=n=>Number(n||0).toFixed(2);
const MSG={start_mining:['Mining started','Your 3-hour countdown is live'],time_boost:['Time boost applied','−30 minutes off this session'],coin_boost:['Coin boost active','+25% mining rate this session']};
const R=88,C=2*Math.PI*R;
/* Precision reactor dial: tick ring + progress arc + core button. Emerald pulse only while mining. */
function Reactor({prog,running,done,hms,amount,onClick}){
  const on=running||done,lit=Math.round(prog*72),ang=-Math.PI/2+prog*2*Math.PI;
  return <div className="relative w-60 h-60 mx-auto">
    <svg viewBox="0 0 220 220" className="absolute inset-0 w-full h-full pointer-events-none" fill="none">
      {Array.from({length:72},(_,i)=><line key={i} x1="110" y1="3" x2="110" y2={i%6===0?13:8} transform={`rotate(${i*5} 110 110)`}
        stroke={on&&i<lit?'#059669':'#CBD5E1'} strokeOpacity={on&&i<lit?1:i%6===0?.95:.55} strokeWidth={i%6===0?1.5:1}/>)}
      <circle cx="110" cy="110" r={R} stroke="#E8EDEC" strokeWidth="6"/>
      {on&&<circle cx="110" cy="110" r={R} stroke="#10B981" strokeWidth="6" strokeLinecap="round" strokeDasharray={`${C*prog} ${C}`} transform="rotate(-90 110 110)" style={{transition:'stroke-dasharray 1s linear'}}/>}
      {on&&prog>0.01&&prog<0.999&&<circle cx={110+R*Math.cos(ang)} cy={110+R*Math.sin(ang)} r="5.5" fill="#fff" stroke="#059669" strokeWidth="2.5"/>}
      {running&&<circle cx="110" cy="110" r="97" stroke="#10B981" strokeOpacity=".3" className="animate-pulse"/>}
      <circle cx="110" cy="110" r="76" stroke="#E2E8F0"/>
    </svg>
    <button disabled={running} onClick={onClick} aria-label={running?'Mining in progress':done?'Claim reward':'Start mining'}
      className={`absolute inset-[44px] rounded-full flex flex-col items-center justify-center gap-0.5 transition duration-200 active:scale-[.97] disabled:active:scale-100 ${done?'bg-emerald-600 border border-emerald-600 shadow-coreDone':running?'bg-white border border-emerald-200 shadow-coreOn':'bg-[radial-gradient(circle_at_30%_22%,#fff,#F1F5F9_85%)] border border-slate-200 shadow-core'}`}>
      {running?<><span className="lbl !text-emerald-600">Mining</span><span className="num text-[26px] font-bold text-ink leading-none mt-1">{hms}</span><span className="text-[10px] text-slate-400 mt-1">remaining</span></>
       :done?<><Check size={22} className="text-white" strokeWidth={2.25}/><span className="text-[12px] font-bold uppercase tracking-[0.14em] text-white mt-0.5">Claim</span><span className="num text-[11px] text-emerald-100">+{amount} HNR</span></>
       :<><Pickaxe size={22} className="text-emerald-600"/><span className="text-[12px] font-bold uppercase tracking-[0.14em] text-ink mt-0.5">Start</span><span className="text-[10px] text-slate-400">3-hour session</span></>}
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
  if(!s) return <div className="p-4 space-y-3"><Sk c="h-44"/><Sk c="h-80"/><div className="grid grid-cols-2 gap-3"><Sk c="h-36"/><Sk c="h-36"/><Sk c="h-36"/><Sk c="h-36"/></div></div>;
  const ses=s.session&&s.session.id?s.session:null;
  const st=ses?new Date(ses.started_at).getTime():0,en=ses?new Date(ses.ends_at).getTime():0;
  const open=!!ses&&!ses.claimed,running=open&&now<en,done=open&&now>=en;
  const prog=running?Math.min(1,Math.max(0,(now-st)/(en-st))):done?1:0;
  const rate=s.rate*(1+s.machine_boost/100)*(1+(open?ses.boost_pct:0)/100);
  const left=running?Math.max(0,Math.floor((en-now)/1000)):0;
  const hms=`${String(Math.floor(left/3600)).padStart(2,'0')}:${String(Math.floor(left%3600/60)).padStart(2,'0')}:${String(left%60).padStart(2,'0')}`;
  const onCore=running?undefined:done?act('claim_mining','claim'):act('start_mining','start');
  const mined=rate*3*prog;
  return <div className="p-4 space-y-3.5">{AdModal}
    {/* Balance hero */}
    <div className="relative overflow-hidden rounded-3xl p-5 text-white bg-gradient-to-br from-emerald-600 to-emerald-800 shadow-hero">
      <span className="absolute inset-0 opacity-[.08]" style={{backgroundImage:'repeating-linear-gradient(135deg,#fff 0 1px,transparent 1px 16px)'}}/>
      <span className="absolute -right-14 -top-14 w-48 h-48 rounded-full border border-white/10"/><span className="absolute -right-4 -top-4 w-28 h-28 rounded-full border border-white/10"/>
      <div className="relative flex items-center justify-between"><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-100/80">HNR balance</p>
        <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.15] border border-white/[0.15] text-[11px] num font-medium"><CircleDollarSign size={12}/>{f(s.usdt)} USDT</span></div>
      <p className="relative num text-[42px] leading-none font-bold mt-4 tracking-tight">{f(s.points)}</p>
      <p className="relative text-[11px] text-emerald-100/70 mt-1.5">HanuraCoin points</p>
      <div className="relative mt-5"><div className="flex justify-between text-[10px] font-semibold uppercase tracking-wider text-emerald-100/80 mb-1.5"><span>Halving stage {s.stage}/10</span><span className="num">{Math.round(s.stage_progress*100)}% to next</span></div>
        <div className="h-1.5 rounded-full bg-white/20 overflow-hidden"><div className="h-full rounded-full bg-white transition-all duration-500" style={{width:`${s.stage_progress*100}%`}}/></div></div>
    </div>
    {/* Mining reactor */}
    <div className="card py-6 flex flex-col items-center gap-4 bg-[radial-gradient(circle_at_50%_0%,rgba(16,185,129,.06),transparent_65%)]">
      <Reactor prog={prog} running={running} done={done} hms={hms} amount={t2(mined)} onClick={onCore}/>
      <div className="flex items-center gap-2">
        <Pill c={running?'green':done?'green':'slate'}><Dot on={running}/>{running?'Mining in progress':done?'Session complete':'Idle · ready to start'}</Pill>
        <Pill c="slate"><Zap size={10}/><span className="num">{t2(rate)}</span> pts/hr</Pill></div>
    </div>
    {/* Telemetry & boosts */}
    <div className="grid grid-cols-2 gap-3">
      <div className="card p-3.5 flex flex-col gap-2.5"><div className="flex justify-between items-start"><Ico i={Gauge}/><Pill c={running?'green':'slate'}>{running?'Live':'Idle'}</Pill></div>
        <div><p className="lbl">Hash rate</p><p className="num text-xl font-bold mt-0.5">{t2(rate)}<span className="text-[10px] text-slate-400 font-medium"> /hr</span></p></div>
        <p className="text-[10px] text-slate-400 mt-auto">Base {f(s.rate)} · Machines +{s.machine_boost}%</p></div>
      <div className="card p-3.5 flex flex-col gap-2.5"><div className="flex justify-between items-start"><Ico i={Coins}/><Pill c={done?'green':running?'green':'slate'}>{done?'Ready':running?'Mining':'Idle'}</Pill></div>
        <div><p className="lbl">Session mined</p><p className="num text-xl font-bold mt-0.5">{t2(open?mined:0)}</p></div>
        <button disabled={!done} onClick={act('claim_mining','claim')} className="btn-primary w-full !py-2 mt-auto">Claim</button></div>
      <div className="card p-3.5 flex flex-col gap-2.5"><div className="flex justify-between items-start"><Ico i={Clock} c="slate"/><Pill c="slate"><span className="num">{open?ses.time_boosts:0}/2</span> used</Pill></div>
        <div><p className="lbl">Time boost</p><p className="text-[15px] font-bold mt-0.5">−30 minutes</p></div>
        <button disabled={!running||ses.time_boosts>=2} onClick={act('time_boost','time_boost')} className="btn-soft w-full !py-2 mt-auto">Watch ad</button></div>
      <div className="card p-3.5 flex flex-col gap-2.5"><div className="flex justify-between items-start"><Ico i={Rocket}/><Pill c={open&&ses.boost_pct>0?'green':'slate'}>{open&&ses.boost_pct>0?'Active':'Off'}</Pill></div>
        <div><p className="lbl">Coin boost</p><p className="text-[15px] font-bold mt-0.5">+25% rate</p></div>
        <button disabled={!running||ses.boost_pct>0} onClick={act('coin_boost','coin_boost')} className="btn-amber w-full !py-2 mt-auto">{running&&ses.boost_pct>0?'Boosted':'Watch ad'}</button></div>
    </div>
    <CommunityMilestone/>
    <RoadmapCard/>
    <div className="card p-3.5 grid grid-cols-3 divide-x divide-slate-100 text-center">
      {[[Coins,'500,000','HNR pool'],[Trophy,'20,000','Top eligible'],[Timer,'3h','Session']].map(([I,v,l])=><div key={l} className="px-1"><I size={15} className="mx-auto text-emerald-600 mb-1.5"/><p className="num text-sm font-bold">{v}</p><p className="lbl mt-0.5">{l}</p></div>)}</div>
  </div>;
}
