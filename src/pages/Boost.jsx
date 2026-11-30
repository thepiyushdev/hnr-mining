import {useEffect,useState,useCallback} from 'react';import {Zap,Wallet,Plus,Cpu,Check} from 'lucide-react';
import {sb} from '../lib/supabase';import {Ico,Pill,f} from '../components/ui.jsx';
const TIER=['STARTER','POPULAR','PRO','ELITE','WHALE'],TC=['slate','indigo','green','amber','rose'];
export default function Boost({go}){
  const [ms,setMs]=useState([]),[p,setP]=useState(null),[s,setS]=useState(null);
  const load=useCallback(async()=>{const [a,b,c]=await Promise.all([sb.from('machines').select('*').order('price_usdt'),sb.rpc('get_profile'),sb.rpc('get_state')]);setMs(a.data||[]);setP(b.data);setS(c.data)},[]);
  useEffect(()=>{load()},[load]);
  const buy=async m=>{if(!confirm(`Buy ${m.name} for $${m.price_usdt} USDT?`))return;const {error}=await sb.rpc('buy_machine',{mid:m.id});if(error)alert(error.message);load()};
  const owned=n=>p?.machines.filter(x=>x.name===n).length||0;
  return <div className="p-4 space-y-4">
    <div className="rounded-3xl p-4 text-white bg-gradient-to-br from-indigo-600 to-blue-600 shadow-[0_14px_30px_-12px_rgba(79,70,229,.6)]">
      <div className="grid grid-cols-2 gap-3"><div><p className="text-xs text-indigo-100">Permanent Multiplier</p><p className="num text-3xl font-bold text-amber-300">+{s?.machine_boost||0}%</p></div>
        <div className="text-right"><p className="text-xs text-indigo-100">USDT Balance</p><p className="num text-3xl font-bold">{f(p?.usdt)}</p></div></div>
      <button onClick={()=>go?.('Wallet')} className="btn w-full mt-3 bg-white text-indigo-600"><Plus size={14}/>Deposit USDT</button></div>
    {ms.map((m,i)=>{const n=owned(m.name),eff=(s?.rate||0)*(1+((s?.machine_boost||0)+Number(m.boost_pct))/100),t=Math.min(i,4);return(
      <div key={m.id} className={`card p-4 space-y-3 ${t===1?'ring-2 ring-indigo-500/60':''}`}>
        <div className="flex items-center gap-3"><Ico i={Cpu} c={['slate','indigo','emerald','amber','rose'][t]}/><div className="flex-1"><p className="font-extrabold">{m.name}</p><Pill c={TC[t]}>{TIER[t]}</Pill></div>
          {n>0&&<Pill c="green"><Check size={11}/>Active ×{n}</Pill>}</div>
        <div className="grid grid-cols-2 gap-2"><div className="rounded-xl bg-emerald-50 p-2.5"><p className="num text-2xl font-bold text-emerald-600">+{m.boost_pct}%</p><p className="text-[10px] text-emerald-700/70 font-semibold">Permanent boost</p></div>
          <div className="rounded-xl bg-slate-50 p-2.5"><p className="num text-lg font-bold flex items-center gap-1"><Zap size={13} className="text-amber-500"/>{f(eff)}</p><p className="text-[10px] text-slate-400 font-semibold">pts/hr after buying</p></div></div>
        <button onClick={()=>buy(m)} className="btn-primary w-full !py-2.5 !text-sm">{n>0?'Buy another':'Buy'} · ${m.price_usdt} USDT</button></div>)})}
  </div>;
}
