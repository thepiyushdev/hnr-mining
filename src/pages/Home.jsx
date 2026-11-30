import {useEffect,useState,useCallback} from 'react';import {Zap,Clock,Rocket,Gauge,Pickaxe,Coins,Trophy,Timer,CircleDollarSign} from 'lucide-react';
import {sb} from '../lib/supabase';import {useAds} from '../hooks/useAds.jsx';import {Ico,Pill,Bar,f} from '../components/ui.jsx';
export default function Home({onState}){
  const [s,setS]=useState(null);const [now,setNow]=useState(Date.now());const {triggerRewardedAd,AdModal}=useAds();
  const load=useCallback(async()=>{const {data}=await sb.rpc('get_state');setS(data);onState?.(data)},[]);
  useEffect(()=>{load();const t=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(t)},[load]);
  const act=(fn,ad)=>()=>triggerRewardedAd(ad,async()=>{const {error}=await sb.rpc(fn);if(error)alert(error.message);load()});
  if(!s) return <p className="p-8 text-center text-slate-400 text-sm">Loading…</p>;
  const ses=s.session,st=ses&&new Date(ses.started_at).getTime(),en=ses&&new Date(ses.ends_at).getTime();
  const active=ses&&!ses.claimed,done=active&&now>=en;
  const prog=active?Math.min(1,(now-st)/(en-st)):0;
  const rate=s.rate*(1+s.machine_boost/100)*(1+(active?ses.boost_pct:0)/100);
  const left=active?Math.max(0,Math.ceil((en-now)/1000)):0;
  const hms=`${String(Math.floor(left/3600)).padStart(2,'0')}:${String(Math.floor(left%3600/60)).padStart(2,'0')}:${String(left%60).padStart(2,'0')}`;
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
        {active&&!done&&<span className="absolute inset-0 rounded-full bg-emerald-400/25 animate-ping"/>}
        <span className={`absolute inset-0 rounded-full border-2 ${active?'border-emerald-200':'border-indigo-100'}`}/>
        <span className={`absolute inset-3 rounded-full ${active?'bg-emerald-50':'bg-indigo-50'}`}/>
        <button disabled={active} onClick={act('start_mining','start')} className={`relative w-40 h-40 rounded-full grid place-items-center text-white transition active:scale-95 ${active?'bg-gradient-to-br from-emerald-400 to-emerald-600 shadow-coreOn':'bg-gradient-to-br from-indigo-500 to-blue-600 shadow-core'}`}>
          <span className="absolute inset-2 rounded-full border border-white/30"/>
          <span className="flex flex-col items-center gap-1"><Pickaxe size={26} className={active&&!done?'animate-pulse':''}/>
            <span className="num text-xl font-bold">{active?(done?'READY':hms):'START'}</span>
            <span className="text-[10px] font-semibold opacity-80">{active?(done?'Claim below':'Mining…'):'Tap to mine'}</span></span></button></div>
      <span className="pill bg-emerald-50 text-emerald-600 !text-xs !px-3 !py-1 num"><Zap size={12}/>{f(rate)} pts/hr</span>
    </div>
    <div className="grid grid-cols-2 gap-3">
      <div className="card p-3 space-y-2"><div className="flex justify-between items-start"><Ico i={Gauge} c="indigo"/><Pill c={active?'green':'slate'}>{active?'Live':'Idle'}</Pill></div>
        <p className="lbl">Hash Rate</p><p className="num text-lg font-bold">{f(rate)}<span className="text-[10px] text-slate-400"> /hr</span></p>
        <p className="text-[10px] text-slate-400">Base {f(s.rate)} · Machines +{s.machine_boost}%</p></div>
      <div className="card p-3 space-y-2"><div className="flex justify-between items-start"><Ico i={Coins} c="amber"/><Pill c={done?'green':'amber'}>{done?'Ready':'Mining'}</Pill></div>
        <p className="lbl">Session Mined</p><p className="num text-lg font-bold">{f(active?rate*3*prog:0)}</p>
        <button disabled={!done} onClick={act('claim_mining','claim')} className="btn-em w-full">Claim</button></div>
      <div className="card p-3 space-y-2"><div className="flex justify-between items-start"><Ico i={Clock} c="sky"/><Pill c="indigo">{active?ses.time_boosts:0}/2</Pill></div>
        <p className="lbl">Time Boost</p><p className="text-sm font-bold">−30 minutes</p>
        <button disabled={!active||done||ses.time_boosts>=2} onClick={act('time_boost','time_boost')} className="btn-primary w-full">Watch Ad</button></div>
      <div className="card p-3 space-y-2"><div className="flex justify-between items-start"><Ico i={Rocket} c="emerald"/><Pill c={active&&ses.boost_pct>0?'green':'slate'}>{active&&ses.boost_pct>0?'Active':'Off'}</Pill></div>
        <p className="lbl">Coin Boost</p><p className="text-sm font-bold">+25% rate</p>
        <button disabled={!active||done||ses.boost_pct>0} onClick={act('coin_boost','coin_boost')} className="btn-amber w-full">{active&&ses.boost_pct>0?'Boosted':'Watch Ad'}</button></div>
    </div>
    <div className="card p-3 grid grid-cols-3 divide-x divide-slate-100 text-center">
      {[[Coins,'500,000','HNR Pool'],[Trophy,'20,000','Top Eligible'],[Timer,'3h','Session']].map(([I,v,l])=><div key={l} className="px-1"><I size={15} className="mx-auto text-indigo-500 mb-1"/><p className="num text-sm font-bold">{v}</p><p className="text-[10px] text-slate-400">{l}</p></div>)}</div>
  </div>;
}
