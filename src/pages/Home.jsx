import {ConfettiLayer,confettiBurst} from '../components/Confetti.jsx';
import WelcomePass from '../components/WelcomePass.jsx';
import EligibilityStrip from '../components/EligibilityStrip.jsx';
import {LiveMined,LiveRate} from '../components/LiveMined.jsx';
import {useEffect,useState,useCallback} from 'react';import {Zap,Clock,Rocket,Gauge,Pickaxe,Coins,Trophy,Timer,CircleDollarSign,ListChecks,Users,Wallet as WalletI,Crown,Star} from 'lucide-react';
import {sb} from '../lib/supabase';import {useAds} from '../hooks/useAds.jsx';import {Ico,Pill,Dot,Bar,f,Sk,toast,celebrate,useCountUp} from '../components/ui.jsx';
import {sfx} from '../lib/sound.js';import RoadmapCard,{CommunityMilestone} from './Roadmap.jsx';
const t2=n=>Number(n||0).toFixed(2);
const MSG={start_mining:['Mining started','Your 3-hour countdown is live'],time_boost:['Time boost applied','−30 minutes off this session'],coin_boost:['Coin boost active','+25% mining rate this session']};
const RANKS=[['Rookie',0],['Miner',1000],['Pro',5000],['Elite',25000],['Legend',100000]];
const QA=[['Tasks',ListChecks,'violet'],['Boost',Zap,'amber'],['Refer',Users,'rose'],['Wallet',WalletI,'sky']];
const R=88,C=2*Math.PI*R;
/* Reactor dial: rainbow tick ring + gradient arc + orbiting sparks. Violet = idle, emerald = mining, amber = ready to claim. */
function Reactor({prog,running,done,hms,amount,onClick}){
  const on=running||done,lit=Math.round(prog*72),ang=-Math.PI/2+prog*2*Math.PI;
  return <div className="relative w-60 h-60 mx-auto">
    <span className="absolute -inset-3 rounded-full border border-dashed border-violet-200/80 animate-orbit-slow"/>
    {running&&[0,1,2].map(k=><span key={k} className="absolute inset-0 animate-orbit pointer-events-none" style={{transform:`rotate(${k*120}deg)`,animationDuration:`${6+k*2}s`}}><span className={`absolute left-1/2 top-0 -ml-1 w-2 h-2 rounded-full ${['bg-cyan-400 shadow-glow-sky','bg-emerald-400 shadow-glow-emerald','bg-violet-400 shadow-glow-violet'][k]}`}/></span>)}
    <svg viewBox="0 0 220 220" className="absolute inset-0 w-full h-full pointer-events-none" fill="none">
      <defs><linearGradient id="arc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#10B981"/><stop offset=".5" stopColor="#06B6D4"/><stop offset="1" stopColor="#8B5CF6"/></linearGradient>
        <linearGradient id="arcd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FCD34D"/><stop offset="1" stopColor="#F97316"/></linearGradient></defs>
      {Array.from({length:72},(_,i)=><line key={i} x1="110" y1="3" x2="110" y2={i%6===0?13:8} transform={`rotate(${i*5} 110 110)`}
        stroke={on&&i<lit?(done?`hsl(${40-i*.2} 95% 52%)`:`hsl(${150+i*1.6} 78% 46%)`):'#CBD5E1'} strokeOpacity={on&&i<lit?1:i%6===0?.95:.55} strokeWidth={i%6===0?1.6:1}/>)}
      <circle cx="110" cy="110" r={R} stroke="#E5EAF5" strokeWidth="7"/>
      {on&&<circle cx="110" cy="110" r={R} stroke={done?'url(#arcd)':'url(#arc)'} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${C*prog} ${C}`} transform="rotate(-90 110 110)" style={{transition:'stroke-dasharray 1s linear'}}/>}
      {on&&prog>0.01&&prog<0.999&&<circle cx={110+R*Math.cos(ang)} cy={110+R*Math.sin(ang)} r="6" fill="#fff" stroke="#8B5CF6" strokeWidth="3"/>}
      <circle cx="110" cy="110" r="77" stroke="#E2E8F0"/>
    </svg>
    {!on&&<span className="absolute inset-[40px] rounded-full bg-violet-400/40 animate-ring"/>}
    {done&&<span className="absolute inset-[44px] rounded-full bg-amber-400/40 animate-ring"/>}
    <div className={`absolute inset-[44px] ${!on?'animate-float-slow':''}`}>
      <button disabled={running} onClick={onClick} aria-label={running?'Mining in progress':done?'Claim reward':'Start mining'}
        className={`relative overflow-hidden w-full h-full rounded-full flex flex-col items-center justify-center gap-0.5 text-white border-2 border-white/50 transition duration-200 active:scale-[.96] disabled:active:scale-100 ${done?'bg-g-amber shadow-glow-amber':running?'bg-g-emerald shadow-glow-emerald':'bg-g-violet shadow-glow-violet'}`}>
        <span className="absolute inset-0 bg-[radial-gradient(circle_at_30%_18%,rgba(255,255,255,.5),transparent_52%)] pointer-events-none"/>
        <span className="absolute inset-y-0 w-1/2 bg-g-shine animate-sweep pointer-events-none"/>
        {running?<><span className="relative text-[10px] font-bold uppercase tracking-[0.16em] text-white/80">Mining</span><span className="relative num text-[27px] font-bold leading-none mt-0.5">{hms}</span><span className="relative text-[10px] text-white/70 mt-1">remaining</span></>
         :done?<><Coins size={22} className="relative"/><span className="relative font-display text-[13px] font-extrabold uppercase tracking-[0.14em] mt-0.5">Claim</span><span className="relative num text-[11px] text-white/90">+{amount} HNR</span></>
         :<><Pickaxe size={22} className="relative"/><span className="relative font-display text-[13px] font-extrabold uppercase tracking-[0.14em] mt-0.5">Start</span><span className="relative text-[10px] font-bold uppercase tracking-[0.2em] text-white animate-pulse">Tap to start</span></>}
      </button></div></div>;
}
export default function Home({onState,go}){
  const [s,setS]=useState(null);const [now,setNow]=useState(Date.now());const {triggerRewardedAd,AdModal}=useAds();
  const pts=useCountUp(s?.points||0);
  const load=useCallback(async()=>{const {data,error}=await sb.rpc('get_state');if(error)toast('error','Could not load',error.message);setS(data);onState?.(data);return data},[]);
  useEffect(()=>{load();const t=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(t)},[load]);
  const act=(fn,ad)=>()=>triggerRewardedAd(ad,async()=>{
    const {error}=await sb.rpc(fn);
    if(error){/not ready/i.test(error.message)?toast('warn','Not ready yet','Your session is still finishing…'):toast('error','Action failed',error.message);return load()}
    const d=await load();
    if(fn==='claim_mining')celebrate({title:'Reward claimed',value:'+'+t2(d?.session?.reward)+' HNR',sub:'Points added to your balance'});
    else{toast('success',MSG[fn][0],MSG[fn][1],{quiet:true});fn==='start_mining'?sfx.start():sfx.coin()}
  });
  if(!s) return <div className="p-4 space-y-3.5"><Sk c="h-52"/><Sk c="h-24"/><Sk c="h-80"/><div className="grid grid-cols-2 gap-3"><Sk c="h-36"/><Sk c="h-36"/><Sk c="h-36"/><Sk c="h-36"/></div></div>;
  const ses=s.session&&s.session.id?s.session:null;
  const st=ses?new Date(ses.started_at).getTime():0,en=ses?new Date(ses.ends_at).getTime():0;
  const open=!!ses&&!ses.claimed,running=open&&now<en,done=open&&now>=en;
  const prog=running?Math.min(1,Math.max(0,(now-st)/(en-st))):done?1:0;
  const rate=s.rate*(1+s.machine_boost/100)*(1+(open?ses.boost_pct:0)/100);
  const left=running?Math.max(0,Math.floor((en-now)/1000)):0;
  const hms=`${String(Math.floor(left/3600)).padStart(2,'0')}:${String(Math.floor(left%3600/60)).padStart(2,'0')}:${String(left%60).padStart(2,'0')}`;
  const FIRST_SESSION_AD=false; // true = show the rewarded 'start' ad before a first-timer's very first session
  const startPass=()=>{const run=async()=>{const {error}=await sb.rpc('start_mining');if(error){toast('error','Action failed',error.message);return load()}await load();toast('success','Mining started','Your 3-hour countdown is live',{quiet:true});sfx.start();confettiBurst()};FIRST_SESSION_AD?triggerRewardedAd('start',run):run()};
  const onCore=running?undefined:done?act('claim_mining','claim'):act('start_mining','start');
  const mined=rate*3*prog;
  const ri=RANKS.reduce((a,[,t],i)=>Number(s.points)>=t?i:a,0),nx=RANKS[ri+1],rp=nx?(Number(s.points)-RANKS[ri][1])/(nx[1]-RANKS[ri][1]):1;
  return <div className="p-4 space-y-3.5">{AdModal}<ConfettiLayer/><WelcomePass s={s} onStart={startPass}/>
    {/* Balance hero */}
    <div className="relative overflow-hidden rounded-3xl p-5 text-white bg-g-hero bg-[length:220%_220%] animate-gradx shadow-hero">
      <span className="absolute inset-0 opacity-[.07]" style={{backgroundImage:'repeating-linear-gradient(135deg,#fff 0 1px,transparent 1px 16px)'}}/>
      <span className="absolute -right-14 -top-14 w-48 h-48 rounded-full border border-white/20"/><span className="absolute -right-4 -top-4 w-28 h-28 rounded-full border border-white/20"/>
      {[8,22,38,56,72,88].map((l,i)=><span key={i} className="absolute bottom-0 w-1.5 h-1.5 rounded-full bg-white/70 animate-rise" style={{left:`${l}%`,animationDelay:`${i*.55}s`}}/>)}
      <span className="absolute inset-y-0 w-1/3 bg-g-shine animate-sweep pointer-events-none"/>
      <div className="relative flex items-center justify-between"><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/80">HNR balance</p>
        <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 border border-white/25 text-[11px] num font-medium"><CircleDollarSign size={12}/>{f(s.usdt)} USDT</span></div>
      <p className="relative font-display text-[42px] leading-none font-extrabold mt-4 tracking-tight tabular-nums">{f(pts)}</p>
      <div className="relative mt-3 flex items-center gap-2"><span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/20 border border-white/25 text-[10px] font-bold uppercase tracking-wider"><Crown size={10}/>Lv.{ri+1} {RANKS[ri][0]}</span>
        <span className="text-[10px] text-white/75 num">{nx?`${f(nx[1]-Number(s.points))} to ${nx[0]}`:'Max level'}</span></div>
      <div className="relative h-1 rounded-full bg-white/20 overflow-hidden mt-2"><div className="h-full rounded-full bg-white" style={{width:`${rp*100}%`}}/></div>
      <div className="relative mt-4"><div className="flex justify-between text-[10px] font-semibold uppercase tracking-wider text-white/80 mb-1.5"><span>Halving stage {s.stage}/10</span><span className="num">{Math.round(s.stage_progress*100)}% to next</span></div>
        <div className="h-1.5 rounded-full bg-white/20 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-amber-200 to-white transition-all duration-500" style={{width:`${s.stage_progress*100}%`}}/></div></div>
    </div>
    {/* Quick actions */}
    <div className="grid grid-cols-4 gap-2.5">{QA.map(([n,I,c])=><button key={n} onClick={()=>go?.(n)} className="card py-3 flex flex-col items-center gap-2 active:scale-95"><Ico i={I} c={c}/><span className="text-[11px] font-semibold text-slate-700">{n}</span></button>)}</div>
    {/* Mining reactor */}
    <div className="card py-7 flex flex-col items-center gap-5 bg-[radial-gradient(circle_at_50%_0%,rgba(139,92,246,.09),transparent_62%)]">
      <Reactor prog={prog} running={running} done={done} hms={hms} amount={t2(mined)} onClick={onCore}/>
      <div className="flex items-center gap-2 flex-wrap justify-center">
        <Pill c={running?'green':done?'amber':'violet'}><Dot on={running||done} c={done?'bg-amber-500':'bg-emerald-500'}/>{running?'Mining in progress':done?'Reward ready':'Idle · ready to start'}</Pill>
        <LiveRate rate={rate} running={running}/></div>
    </div>
    {/* Telemetry & boosts */}
    <div className="grid grid-cols-2 gap-3">
      <div className="card p-3.5 flex flex-col gap-2.5"><div className="flex justify-between items-start"><Ico i={Gauge} c="emerald"/><Pill c={running?'green':'slate'}>{running?'Live':'Idle'}</Pill></div>
        <div><p className="lbl">Hash rate</p><p className="num text-xl font-bold mt-0.5">{t2(rate)}<span className="text-[10px] text-slate-400 font-medium"> /hr</span></p></div>
        <p className="text-[10px] text-slate-400 mt-auto">Base {f(s.rate)} · Machines +{s.machine_boost}%</p></div>
      <div className="card p-3.5 flex flex-col gap-2.5"><div className="flex justify-between items-start"><Ico i={Coins} c="amber"/><Pill c={done?'amber':running?'green':'slate'}>{done?'Ready':running?'Mining':'Idle'}</Pill></div>
        <div><p className="lbl">Session mined</p><LiveMined session={ses} rate={rate}/></div>
        <button disabled={!done} onClick={act('claim_mining','claim')} className="btn-amber w-full !py-2 mt-auto">Claim</button></div>
      <div className="card p-3.5 flex flex-col gap-2.5"><div className="flex justify-between items-start"><Ico i={Clock} c="sky"/><Pill c="sky"><span className="num">{open?ses.time_boosts:0}/2</span> used</Pill></div>
        <div><p className="lbl">Time boost</p><p className="font-display text-[15px] font-bold mt-0.5">−30 minutes</p></div>
        <button disabled={!running||ses.time_boosts>=2} onClick={act('time_boost','time_boost')} className="btn-sky w-full !py-2 mt-auto">Watch ad</button></div>
      <div className="card p-3.5 flex flex-col gap-2.5"><div className="flex justify-between items-start"><Ico i={Rocket} c="violet"/><Pill c={open&&ses.boost_pct>0?'green':'slate'}>{open&&ses.boost_pct>0?'Active':'Off'}</Pill></div>
        <div><p className="lbl">Coin boost</p><p className="font-display text-[15px] font-bold mt-0.5">+25% rate</p></div>
        <button disabled={!running||ses.boost_pct>0} onClick={act('coin_boost','coin_boost')} className="btn-violet w-full !py-2 mt-auto">{running&&ses.boost_pct>0?'Boosted':'Watch ad'}</button></div>
    </div>
    <EligibilityStrip go={go} refreshKey={s.points}/>
    <CommunityMilestone/>
    <RoadmapCard/>
    <div className="card p-3.5 grid grid-cols-3 divide-x divide-slate-100 text-center">
      {[[Coins,'500,000','HNR pool','text-emerald-500'],[Trophy,'20,000','Top eligible','text-amber-500'],[Timer,'3h','Session','text-violet-500']].map(([I,v,l,c])=><div key={l} className="px-1"><I size={16} className={`mx-auto ${c} mb-1.5`}/><p className="num text-sm font-bold">{v}</p><p className="lbl mt-0.5">{l}</p></div>)}</div>
  </div>;
}
