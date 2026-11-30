import {useEffect,useState,useCallback} from 'react';import {Zap,Clock,Rocket,Gauge,Pickaxe} from 'lucide-react';
import {sb} from '../lib/supabase';import {useAds} from '../hooks/useAds.jsx';
const f=n=>Number(n||0).toLocaleString(undefined,{maximumFractionDigits:2});
export default function Home({onState}){
  const [s,setS]=useState(null);const [now,setNow]=useState(Date.now());const {triggerRewardedAd,AdModal}=useAds();
  const load=useCallback(async()=>{const {data}=await sb.rpc('get_state');setS(data);onState?.(data)},[]);
  useEffect(()=>{load();const t=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(t)},[load]);
  const act=(fn,ad)=>()=>triggerRewardedAd(ad,async()=>{const {error}=await sb.rpc(fn);if(error)alert(error.message);load()});
  if(!s) return <p className="p-6 text-zinc-400">Loading…</p>;
  const ses=s.session,st=ses&&new Date(ses.started_at).getTime(),en=ses&&new Date(ses.ends_at).getTime();
  const active=ses&&!ses.claimed,done=active&&now>=en;
  const prog=active?Math.min(1,(now-st)/(en-st)):0;
  const rate=s.rate*(1+s.machine_boost/100)*(1+(active?ses.boost_pct:0)/100);
  const left=active?Math.max(0,Math.ceil((en-now)/1000)):0;
  const hms=`${String(Math.floor(left/3600)).padStart(2,'0')}:${String(Math.floor(left%3600/60)).padStart(2,'0')}:${String(left%60).padStart(2,'0')}`;
  return <div className="p-4 space-y-5">
    {AdModal}
    <div className="glass p-4 text-center">
      <p className="text-xs text-zinc-400">HNR Points</p><p className="text-3xl font-bold text-emerald-400">{f(s.points)}</p>
      <p className="text-xs text-amber-400 mt-1">Halving {s.stage}/10</p>
      <div className="h-1.5 bg-white/10 rounded mt-2"><div className="h-full bg-amber-400 rounded" style={{width:`${s.stage_progress*100}%`}}/></div>
    </div>
    <button disabled={active} onClick={act('start_mining','start')}
      className={`mx-auto block w-44 h-44 rounded-full border-2 border-emerald-400 grid place-items-center ${active?'animate-pulse shadow-[0_0_60px_#10b981]':'shadow-[0_0_30px_#10b98160]'} bg-emerald-400/10`}>
      <div className="text-emerald-300 text-center"><Pickaxe className="mx-auto mb-1"/><span className="font-mono">{active?(done?'READY':hms):'START'}</span></div>
    </button>
    <div className="grid grid-cols-2 gap-3">
      <div className="glass p-3"><Gauge size={16} className="text-emerald-400"/><p className="text-xs text-zinc-400 mt-1">Hash Rate</p><p className="font-semibold text-white">{f(rate)} pts/hr</p></div>
      <div className="glass p-3"><Zap size={16} className="text-amber-400"/><p className="text-xs text-zinc-400 mt-1">Session Mined</p>
        <p className="font-semibold text-white">{f(active?rate*3*prog:0)}</p>
        <button disabled={!done} onClick={act('claim_mining','claim')} className="mt-2 w-full text-xs py-1 rounded bg-emerald-500 disabled:opacity-30 text-black font-semibold">Claim</button></div>
      <div className="glass p-3"><Clock size={16} className="text-amber-400"/><p className="text-xs text-zinc-400 mt-1">Time Boost ({active?ses.time_boosts:0}/2)</p>
        <button disabled={!active||done||ses.time_boosts>=2} onClick={act('time_boost','time_boost')} className="mt-2 w-full text-xs py-1 rounded bg-amber-400 disabled:opacity-30 text-black font-semibold">−30 min · Ad</button></div>
      <div className="glass p-3"><Rocket size={16} className="text-emerald-400"/><p className="text-xs text-zinc-400 mt-1">Coin Boost</p>
        <button disabled={!active||done||ses.boost_pct>0} onClick={act('coin_boost','coin_boost')} className="mt-2 w-full text-xs py-1 rounded bg-emerald-400 disabled:opacity-30 text-black font-semibold">{active&&ses.boost_pct>0?'+25% Active':'+25% · Ad'}</button></div>
    </div></div>;
}
