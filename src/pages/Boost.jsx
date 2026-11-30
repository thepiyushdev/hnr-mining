import {useEffect,useState,useCallback} from 'react';import {sb} from '../lib/supabase';
export default function Boost(){
  const [ms,setMs]=useState([]),[p,setP]=useState(null),[s,setS]=useState(null);
  const load=useCallback(async()=>{const [a,b,c]=await Promise.all([sb.from('machines').select('*').order('price_usdt'),sb.rpc('get_profile'),sb.rpc('get_state')]);setMs(a.data||[]);setP(b.data);setS(c.data)},[]);
  useEffect(()=>{load()},[load]);
  const buy=async m=>{if(!confirm(`Buy ${m.name} for $${m.price_usdt} USDT?`))return;const {error}=await sb.rpc('buy_machine',{mid:m.id});if(error)alert(error.message);load()};
  const owned=n=>p?.machines.filter(x=>x.name===n).length||0;
  return <div className="p-4 space-y-3">
    <div className="glass p-3 flex justify-between text-sm"><span>USDT: <b className="text-emerald-400">{Number(p?.usdt||0).toFixed(2)}</b></span><span>Permanent boost: <b className="text-amber-400">+{s?.machine_boost||0}%</b></span></div>
    {ms.map(m=><div key={m.id} className="glass p-3 flex items-center gap-3"><div className="flex-1"><p className="font-semibold">{m.name}</p><p className="text-xs text-amber-400">+{m.boost_pct}% permanent</p></div>
      {owned(m.name)>0&&<span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">Active ×{owned(m.name)}</span>}
      <button onClick={()=>buy(m)} className="text-xs px-3 py-1 rounded bg-emerald-500 text-black font-semibold">${m.price_usdt}</button></div>)}</div>;
}
