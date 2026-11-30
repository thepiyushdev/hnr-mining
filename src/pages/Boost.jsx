import {useEffect,useState,useCallback} from 'react';import {Zap,Plus,Cpu,Check,Crown,Server,RefreshCw} from 'lucide-react';
import {sb} from '../lib/supabase';import {f,Sk,toast,celebrate} from '../components/ui.jsx';
const TI={
  STARTER:{I:Cpu,strip:'from-slate-400 to-blue-500',icon:'from-slate-100 to-blue-100 text-blue-600',badge:'bg-slate-100 text-slate-600',pct:'bg-blue-50 text-blue-600',btn:'from-slate-600 to-blue-600',ring:''},
  POPULAR:{I:Zap,strip:'from-blue-500 to-indigo-500',icon:'from-blue-100 to-indigo-100 text-indigo-600',badge:'bg-indigo-600 text-white',pct:'bg-indigo-50 text-indigo-600',btn:'from-blue-600 to-indigo-600',ring:'ring-2 ring-indigo-400/60'},
  PRO:{I:Server,strip:'from-indigo-500 to-purple-600',icon:'from-indigo-100 to-purple-100 text-purple-600',badge:'bg-purple-50 text-purple-600',pct:'bg-purple-50 text-purple-600',btn:'from-indigo-600 to-purple-600',ring:''},
  WHALE:{I:Crown,strip:'from-amber-400 to-yellow-500',icon:'from-amber-100 to-yellow-100 text-amber-600',badge:'bg-gradient-to-r from-amber-400 to-yellow-500 text-white',pct:'bg-amber-50 text-amber-600',btn:'from-amber-500 to-yellow-500',ring:'ring-2 ring-amber-300/70'}};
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
    celebrate({title:'Machine activated!',value:'+'+m.boost_pct+'%',sub:m.name+' · permanent boost'});load()};
  const owned=n=>p?.machines?.filter(x=>x.name===n).length||0;
  if(!loaded) return <div className="p-4 space-y-4"><Sk c="h-32"/><Sk c="h-52"/><Sk c="h-52"/><Sk c="h-52"/></div>;
  const base=Number(s?.rate||0),mb=Number(s?.machine_boost||0);
  return <div className="p-4 space-y-4">
    <div className="rounded-3xl p-4 text-white bg-gradient-to-br from-indigo-600 to-blue-600 shadow-[0_14px_30px_-12px_rgba(79,70,229,.6)]">
      <div className="grid grid-cols-2 gap-3"><div><p className="text-xs text-indigo-100">Permanent Multiplier</p><p className="num text-3xl font-bold text-amber-300">+{mb}%</p></div>
        <div className="text-right"><p className="text-xs text-indigo-100">USDT Balance</p><p className="num text-3xl font-bold">{f(p?.usdt)}</p></div></div>
      <button onClick={()=>go?.('Wallet')} className="btn w-full mt-3 bg-white text-indigo-600"><Plus size={14}/>Deposit USDT</button></div>
    {ms.length===0&&<div className="card p-8 text-center space-y-3"><Cpu className="mx-auto text-slate-300" size={36}/>
      <p className="font-extrabold">{err?'Could not load machines':'No machines available yet'}</p>
      <p className="text-xs text-slate-400">{err||'Check back soon — new mining rigs are on the way.'}</p>
      <button onClick={load} className="btn-soft mx-auto"><RefreshCw size={13}/>Retry</button></div>}
    {ms.map(m=>{
      const tier=tierOf(Number(m.price_usdt)),T=TI[tier],n=owned(m.name),delta=base*Number(m.boost_pct)/100,total=base*(1+(mb+Number(m.boost_pct))/100);
      return <div key={m.id} className={`card overflow-hidden ${T.ring}`}>
        <div className={`h-1.5 bg-gradient-to-r ${T.strip}`}/>
        <div className="p-4 space-y-3">
          <div className="flex items-center gap-3">
            <span className={`w-12 h-12 shrink-0 rounded-2xl grid place-items-center bg-gradient-to-br ${T.icon}`}><T.I size={24}/></span>
            <div className="flex-1 min-w-0"><div className="flex items-center gap-1.5"><span className={`pill ${T.badge}`}>{tier}</span>{n>0&&<span className="pill bg-emerald-50 text-emerald-600"><Check size={10}/>Owned ×{n}</span>}</div>
              <p className="font-extrabold text-base truncate mt-1">{m.name}</p></div>
            <div className="text-right"><p className="num text-2xl font-bold">${m.price_usdt}</p><p className="text-[10px] text-slate-400 font-semibold">USDT</p></div></div>
          <div className="grid grid-cols-2 gap-2">
            <div className={`rounded-xl p-2.5 ${T.pct}`}><p className="num text-2xl font-bold">+{m.boost_pct}%</p><p className="text-[10px] font-semibold opacity-70">Permanent speed</p></div>
            <div className="rounded-xl bg-emerald-50 text-emerald-600 p-2.5"><p className="num text-lg font-bold flex items-center gap-1"><Zap size={14}/>+{f(delta)}</p><p className="text-[10px] font-semibold opacity-70">pts/hr · total {f(total)}</p></div></div>
          <button onClick={()=>buy(m)} className={`btn w-full !py-2.5 !text-sm text-white shadow-md bg-gradient-to-r ${T.btn}`}>{arm===m.id?'Tap again to confirm':n>0?'Buy Another':'Buy Now'}</button>
        </div></div>})}
  </div>;
}
