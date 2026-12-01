import RoadmapCard,{CommunityMilestone} from './Roadmap.jsx';
import {useEffect,useState,useCallback} from 'react';import {Zap,Clock,Rocket,Gauge,Pickaxe,Coins,Trophy,Timer,CircleDollarSign,Gift} from 'lucide-react';
import {sb} from '../lib/supabase';import {useAds} from '../hooks/useAds.jsx';import {Ico,Pill,f,Sk,toast,celebrate} from '../components/ui.jsx';
const t2=n=>Number(n||0).toFixed(2);
const MSG={start_mining:['Mining started','Your 3-hour countdown is live'],time_boost:['Time boost applied','−30 minutes off this session'],coin_boost:['Coin boost active','+25% mining rate this session']};
export default function Home({onState}){
  const [s,setS]=useState(null);const [now,setNow]=useState(Date.now());const {triggerRewardedAd,AdModal}=useAds();
  const load=useCallback(async()=>{const {data,error}=await sb.rpc('get_state');if(error)toast('error','Could not load',error.message);setS(data);onState?.(data);return data},[]);
  useEffect(()=>{load();const t=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(t)},[load]);
  const act=(fn,ad)=>()=>triggerRewardedAd(ad,async()=>{
    const {error}=await sb.rpc(fn);
    if(error){/not ready/i.test(error.message)?toast('warn','Not ready yet','Your session is still finishing…'):toast('error','Action failed',error.message);return load()}
    const d=await load();
    if(fn==='claim_mining')celebrate({title:'Reward claimed!',value:'+'+t2(d?.session?.reward)+' HNR',sub:'Points added to your balance'});
    else toast('success',...MSG[fn]);
  });
  if(!s) return <div className="p-4 space-y-4"><Sk c="h-36"/><Sk c="h-64"/><div className="grid grid-cols-2 gap-3"><Sk c="h-32"/><Sk c="h-32"/><Sk c="h-32"/><Sk c="h-32"/></div></div>;
  // get_state returns an all-null row when the user has never mined -> require a real id
  const ses=s.session&&s.session.id?s.session:null;
  const st=ses?new Date(ses.started_at).getTime():0,en=ses?new Date(ses.ends_at).getTime():0;
  const open=!!ses&&!ses.claimed;            // an unclaimed session exists
  const running=open&&now<en;                // State B
  const done=open&&now>=en;                  // State C
  const prog=running?Math.min(1,Math.max(0,(now-st)/(en-st))):done?1:0;
  const rate=s.rate*(1+s.machine_boost/100)*(1+(open?ses.boost_pct:0)/100);
  const left=running?Math.max(0,Math.floor((en-now)/1000)):0;
  const hms=`${String(Math.floor(left/3600)).padStart(2,'0')}:${String(Math.floor(left%3600/60)).padStart(2,'0')}:${String(left%60).padStart(2,'0')}`;
  const onCore=running?undefined:done?act('claim_mining','claim'):act('start_mining','start');
  const mined=rate*3*prog;
  return <div className="p-4 space-y-4">{AdModal}
    <div className="relative overflow-hidden rounded-3xl p-5 text-white bg-gradient-to-br from-indigo-600 via-indigo-600 to-blue-600 shadow-[0_18px_40px_-14px_rgba(79,70,229,.6)]">
      <span className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-white/10"/><span className="absolute -right-2 top-16 w-20 h-20 rounded-full bg-white/10"/>
      <div className="relative flex items-center justify-between"><p className="text-xs font-semibold text-indigo-100">Your HNR Points</p>
        <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-bold num"><CircleDollarSign size={13}/>{f(s.usdt)} USDT</span></div>
      <p className="relative num text-4xl font-bold mt-1 tracking-tight">{f(s.points)}</p>
      <div className="relative mt-4"><div className="flex justify-between text-[11px] font-semibold text-indigo-100 mb-1.5"><span>Halving {s.stage}/10</span><span>Next milestone {Math.round(s.stage_progress*100)}%</span></div>
        <div className="h-2 rounded-full bg-white/20 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-amber-300 to-amber-400" style={{width:`${s.stage_progress*100}%`}}/></div></div>
    </div>
    <div className="card py-6 flex flex-col items-center gap-3">
      <div className="relative w-52 h-52 grid place-items-center">
        {(running||done)&&<span className="absolute inset-0 rounded-full bg-emerald-400/25 animate-ping"/>}
        <span className={`absolute inset-0 rounded-full border-2 ${open?'border-emerald-200':'border-indigo-100'}`}/>
        <span className={`absolute inset-3 rounded-full ${open?'bg-emerald-50':'bg-indigo-50'}`}/>
        <button disabled={running} onClick={onCore} className={`relative w-40 h-40 rounded-full grid place-items-center text-white transition active:scale-95 ${open?'bg-gradient-to-br from-emerald-400 to-emerald-600 shadow-coreOn':'bg-gradient-to-br from-indigo-500 to-blue-600 shadow-core'}`}>
          <span className="absolute inset-2 rounded-full border border-white/30"/>
          <span className="flex flex-col items-center gap-1">
            {done?<Gift size={26}/>:<Pickaxe size={26} className={running?'animate-pulse':''}/>}
            <span className={`num font-bold ${running?'text-2xl':'text-sm tracking-wide'}`}>{running?hms:done?'CLAIM REWARD':'START MINING'}</span>
            <span className="text-[10px] font-semibold opacity-80">{running?'Mining…':done?'Tap to collect':'3h Session'}</span></span></button></div>
      <span className="pill bg-emerald-50 text-emerald-600 !text-xs !px-3 !py-1 num"><Zap size={12}/>{t2(rate)} pts/hr</span>
    </div>
    <div className="grid grid-cols-2 gap-3">
      <div className="card p-3 space-y-2"><div className="flex justify-between items-start"><Ico i={Gauge} c="indigo"/><Pill c={running?'green':'slate'}>{running?'Live':'Idle'}</Pill></div>
        <p className="lbl">Hash Rate</p><p className="num text-lg font-bold">{t2(rate)}<span className="text-[10px] text-slate-400"> /hr</span></p>
        <p className="text-[10px] text-slate-400">Base {f(s.rate)} · Machines +{s.machine_boost}%</p></div>
      <div className="card p-3 space-y-2"><div className="flex justify-between items-start"><Ico i={Coins} c="amber"/><Pill c={done?'green':running?'amber':'slate'}>{done?'Ready':running?'Mining':'Idle'}</Pill></div>
        <p className="lbl">Session Mined</p><p className="num text-lg font-bold">{t2(open?mined:0)}</p>
        <button disabled={!done} onClick={act('claim_mining','claim')} className="btn-em w-full">Claim</button></div>
      <div className="card p-3 space-y-2"><div className="flex justify-between items-start"><Ico i={Clock} c="sky"/><Pill c="indigo">{open?ses.time_boosts:0}/2</Pill></div>
        <p className="lbl">Time Boost</p><p className="text-sm font-bold">−30 minutes</p>
        <button disabled={!running||ses.time_boosts>=2} onClick={act('time_boost','time_boost')} className="btn-primary w-full">Watch Ad</button></div>
      <div className="card p-3 space-y-2"><div className="flex justify-between items-start"><Ico i={Rocket} c="emerald"/><Pill c={open&&ses.boost_pct>0?'green':'slate'}>{open&&ses.boost_pct>0?'Active':'Off'}</Pill></div>
        <p className="lbl">Coin Boost</p><p className="text-sm font-bold">+25% rate</p>
        <button disabled={!running||ses.boost_pct>0} onClick={act('coin_boost','coin_boost')} className="btn-amber w-full">{running&&ses.boost_pct>0?'Boosted':'Watch Ad'}</button></div>
    </div>
    <CommunityMilestone/>
    <RoadmapCard/>
    <div className="card p-3 grid grid-cols-3 divide-x divide-slate-100 text-center">
      {[[Coins,'500,000','HNR Pool'],[Trophy,'20,000','Top Eligible'],[Timer,'3h','Session']].map(([I,v,l])=><div key={l} className="px-1"><I size={15} className="mx-auto text-indigo-500 mb-1"/><p className="num text-sm font-bold">{v}</p><p className="text-[10px] text-slate-400">{l}</p></div>)}</div>
  </div>;
}
