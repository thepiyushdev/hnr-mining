import {useEffect,useState,useCallback} from 'react';import {Copy,Check,Circle} from 'lucide-react';import {sb} from '../lib/supabase';
const I='w-full bg-black/40 p-2 rounded text-sm';
export default function Wallet(){
  const [p,setP]=useState(null),[addr,setAddr]=useState(''),[h,setH]=useState({d:[],w:[],m:[]}),[dep,setDep]=useState({amount:'',tx:'',from:''}),[wd,setWd]=useState({pts:'',wallet:''}),[busy,setBusy]=useState(false);
  const load=useCallback(async()=>{
    const [a,b,d,w,m]=await Promise.all([sb.rpc('get_profile'),sb.rpc('get_deposit_address'),sb.from('deposits').select('*').order('id',{ascending:false}),sb.from('withdrawals').select('*').order('id',{ascending:false}),sb.from('user_machines').select('bought_at,machines(name,price_usdt)').order('id',{ascending:false})]);
    setP(a.data);setAddr(b.data||'');setH({d:d.data||[],w:w.data||[],m:m.data||[]})},[]);
  useEffect(()=>{load()},[load]);
  const deposit=async()=>{setBusy(true);const {data,error}=await sb.functions.invoke('verify-bep20-deposit',{body:{amount:Number(dep.amount),tx_hash:dep.tx.trim(),from_address:dep.from.trim()}});setBusy(false);
    if(error){let m=error.message;try{m=(await error.context.json()).error}catch{}return alert(m)}
    alert(data.status==='approved'?`Credited ${data.amount} USDT`:'Submitted — pending admin review');setDep({amount:'',tx:'',from:''});load()};
  const withdraw=async()=>{const {error}=await sb.rpc('request_withdrawal',{pts:Number(wd.pts),wallet:wd.wallet.trim()});if(error)alert(error.message);else alert('Withdrawal requested');load()};
  if(!p) return null;
  const chk=(ok,t)=><p className={`flex items-center gap-2 text-xs ${ok?'text-emerald-400':'text-zinc-400'}`}>{ok?<Check size={14}/>:<Circle size={14}/>}{t}</p>;
  return <div className="p-4 space-y-4">
    <div className="grid grid-cols-2 gap-3"><div className="glass p-3"><p className="text-xs text-zinc-400">HNR Points</p><p className="text-xl font-bold text-emerald-400">{Number(p.points).toFixed(2)}</p></div>
      <div className="glass p-3"><p className="text-xs text-zinc-400">USDT</p><p className="text-xl font-bold text-amber-400">{Number(p.usdt).toFixed(2)}</p></div></div>
    <div className="glass p-3 space-y-1"><p className="text-sm font-semibold">Top 20,000 Eligibility {p.eligible&&'✅'}</p>
      {chk(p.sessions_done>=30,`30 mining sessions (${p.sessions_done}/30)`)}{chk(p.verified_refs>=3,`3 verified referrals (${p.verified_refs}/3)`)}
      <p className="text-[10px] text-zinc-500">…or buy any machine ($1+) for Fast-Track</p>{chk(p.machines.length>0,'Owns a mining machine')}</div>
    <div className="glass p-3 space-y-2"><p className="text-sm font-semibold">Deposit USDT (BEP20)</p>
      <div className="flex gap-2 items-center"><p className="text-[11px] break-all flex-1 text-emerald-300">{addr}</p><button onClick={()=>navigator.clipboard?.writeText(addr)}><Copy size={16}/></button></div>
      <p className="text-[11px] text-amber-400">⚠ Send ONLY USDT on BEP20 (BSC).</p>
      <input className={I} placeholder="Amount (USDT)" type="number" value={dep.amount} onChange={e=>setDep({...dep,amount:e.target.value})}/>
      <input className={I} placeholder="Your sending wallet (0x…)" value={dep.from} onChange={e=>setDep({...dep,from:e.target.value})}/>
      <input className={I} placeholder="Transaction Hash (0x…)" value={dep.tx} onChange={e=>setDep({...dep,tx:e.target.value})}/>
      <button disabled={busy} onClick={deposit} className="w-full py-2 rounded bg-emerald-500 text-black font-semibold text-sm disabled:opacity-40">{busy?'Verifying…':'Submit Deposit'}</button></div>
    <div className="glass p-3 space-y-2"><p className="text-sm font-semibold">Withdraw HNR</p>{!p.eligible&&<p className="text-[11px] text-zinc-400">Locked until eligible.</p>}
      <input className={I} type="number" placeholder="Points" value={wd.pts} onChange={e=>setWd({...wd,pts:e.target.value})}/>
      <input className={I} placeholder="BEP20 wallet (0x…)" value={wd.wallet} onChange={e=>setWd({...wd,wallet:e.target.value})}/>
      <button disabled={!p.eligible} onClick={withdraw} className="w-full py-2 rounded bg-amber-400 text-black font-semibold text-sm disabled:opacity-30">Request Withdrawal</button></div>
    <div className="glass p-3 text-xs space-y-1"><p className="text-sm font-semibold">History</p>
      {h.d.map(x=><p key={'d'+x.id}>Deposit ${x.amount} — {x.status}</p>)}{h.m.map((x,i)=><p key={'m'+i}>Machine {x.machines?.name} −${x.machines?.price_usdt}</p>)}{h.w.map(x=><p key={'w'+x.id}>Withdraw {x.points} pts — {x.status}</p>)}</div></div>;
}
