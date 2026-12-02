import {useEffect,useState,useCallback} from 'react';import {Zap,Plus,Cpu,Check,Crown,Server,RefreshCw,Layers} from 'lucide-react';
import {sb} from '../lib/supabase';import {Ico,f,Sk,toast,celebrate} from '../components/ui.jsx';
/* Hardware tiers: each gets its own color identity. */
const TI={
  STARTER:{I:Cpu,tile:'sky',bar:'bg-g-sky',badge:'bg-sky-50 text-sky-700 border-sky-200',pct:'text-sky-600',btn:'btn-sky',ring:''},
  POPULAR:{I:Zap,tile:'violet',bar:'bg-g-violet',badge:'bg-violet-600 text-white border-violet-600',pct:'text-violet-600',btn:'btn-violet',ring:'!border-violet-300'},
  PRO:{I:Server,tile:'emerald',bar:'bg-g-emerald',badge:'bg-emerald-50 text-emerald-700 border-emerald-200',pct:'text-emerald-600',btn:'btn-primary',ring:''},
  WHALE:{I:Crown,tile:'amber',bar:'bg-g-amber',badge:'bg-g-amber text-white border-amber-400',pct:'text-amber-600',btn:'btn-amber',ring:'!border-amber-300'}};
const tierOf=p=>p<3?'STARTER':p<5?'POPULAR':p<25?'PRO':'WHALE';
export default function Boost({go}){
  const [arm,setArm]=useState(null),[ms,setMs]=useState([]),[p,setP]=useState(null),[s,setS]=useState(null),[loaded,setLoaded]=useState(false),[err,setErr]=useState(null);
  const load=useCallback(async()=>{
    setErr(null);
    // columns per schema.sql: machines(id, name, price_usdt, boost_pct, active)
    const [a,b,c]=await Promise.all([sb.from('machines').select('id,name,price_usdt,boost_pct,active').eq('active',true).order('price_usdt',{ascending:true}),sb.rpc('get_profile'),sb.rpc('get_state')]);
    if(a.error){setErr(a.error.message);toast('error','Could not load machines',a.error.message)}
    if(b.error||c.error)toast('error','Could not load your stats',(b.error||c.error).message);
    setMs(a.data||[]);setP(b.data);setS(c.data);setLoaded(true)},[]);
  useEffect(()=>{load()},[load]);
  const buy=async m=>{
    if(arm!==m.id){setArm(m.id);setTimeout(()=>setArm(a=>a===m.id?null:a),4000);return toast('warn','Tap again to confirm',`${m.name} · $${m.price_usdt} USDT`)}
    setArm(null);const {error}=await sb.rpc('buy_machine',{mid:m.id});if(error)return toast('error','Purchase failed',error.message);
    celebrate({title:'Machine activated',value:'+'+m.boost_pct+'%',sub:m.name+' · permanent boost'});load()};
  const owned=n=>p?.machines?.filter(x=>x.name===n).length||0;
  if(!loaded) return <div className="p-4 space-y-3.5"><Sk c="h-32"/><Sk c="h-56"/><Sk c="h-56"/><Sk c="h-56"/></div>;
  const base=Number(s?.rate||0),mb=Number(s?.machine_boost||0);
  return <div className="p-4 space-y-3.5">
    <div className="card p-4 space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div><p className="lbl">Permanent multiplier</p><p className="num text-[30px] leading-none font-bold bg-g-amber gtext mt-2">+{mb}%</p></div>
        <div className="text-right"><p className="lbl">USDT balance</p><p className="num text-[30px] leading-none font-bold mt-2">{f(p?.usdt)}</p></div></div>
      <button onClick={()=>go?.('Wallet')} className="btn-soft w-full"><Plus size={14}/>Deposit USDT</button></div>
    {ms.length===0&&<div className="card p-8 text-center space-y-3"><Cpu className="mx-auto text-slate-300" size={34}/>
      <p className="font-semibold">{err?'Could not load machines':'No machines available yet'}</p>
      <p className="text-xs text-slate-500">{err||'Check back soon — new mining rigs are on the way.'}</p>
      <button onClick={load} className="btn-soft mx-auto"><RefreshCw size={13}/>Retry</button></div>}
    {ms.map(m=>{
      const tier=tierOf(Number(m.price_usdt)),T=TI[tier],n=owned(m.name),delta=base*Number(m.boost_pct)/100,total=base*(1+(mb+Number(m.boost_pct))/100);
      return <div key={m.id} className={`card overflow-hidden ${T.ring}`}>
        <div className={`h-1.5 ${T.bar}`}/>
        <div className="p-4 space-y-4">
          <div className="flex items-center gap-3">
            <Ico i={T.I} c={T.tile} s={20}/>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5"><span className={`pill border ${T.badge}`}>{tier}</span>{n>0&&<span className="pill border bg-emerald-50 text-emerald-700 border-emerald-200"><Check size={10}/>Owned ×{n}</span>}</div>
              <p className="font-semibold truncate mt-1.5">{m.name}</p></div>
            <div className="text-right"><p className="num text-[22px] leading-none font-bold">${m.price_usdt}</p><p className="lbl mt-1">USDT</p></div></div>
          <div className="grid grid-cols-3 gap-2">
            {[['Boost','+'+m.boost_pct+'%',true],['Gain','+'+f(delta),false],['Total /hr',f(total),false]].map(([l,v,hi])=><div key={l} className="inset p-2.5">
              <p className="lbl">{l}</p><p className={`num text-[15px] font-bold mt-1 ${hi?T.pct:'text-ink'}`}>{v}</p></div>)}</div>
          <button onClick={()=>buy(m)} className={`${T.btn} w-full !py-3`}>{arm===m.id?'Tap again to confirm':n>0?'Buy another':'Buy now'}<span className="opacity-70">·</span><span className="num">${m.price_usdt}</span></button>
        </div></div>})}
    {ms.length>0&&<p className="flex items-center justify-center gap-1.5 text-[10px] text-slate-400 pt-1"><Layers size={11}/>Machine boosts stack permanently</p>}
  </div>;
}
