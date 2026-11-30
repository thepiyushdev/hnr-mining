import {useEffect,useState,useCallback} from 'react';import {Copy,Check,Coins,CircleDollarSign,Trophy,Zap,AlertTriangle,ArrowDownToLine,ArrowUpFromLine,Cpu} from 'lucide-react';
import {sb} from '../lib/supabase';import {Ico,Pill,Bar,stat,f,Sk,toast,copyText} from '../components/ui.jsx';
export default function Wallet(){
  const [p,setP]=useState(null),[addr,setAddr]=useState(''),[h,setH]=useState({d:[],w:[],m:[]}),[dep,setDep]=useState({amount:'',tx:'',from:''}),[wd,setWd]=useState({pts:'',wallet:''}),[busy,setBusy]=useState(false);
  const load=useCallback(async()=>{
    const [a,b,d,w,m]=await Promise.all([sb.rpc('get_profile'),sb.rpc('get_deposit_address'),sb.from('deposits').select('*').order('id',{ascending:false}),sb.from('withdrawals').select('*').order('id',{ascending:false}),sb.from('user_machines').select('bought_at,machines(name,price_usdt)').order('id',{ascending:false})]);
    setP(a.data);setAddr(b.data||'');setH({d:d.data||[],w:w.data||[],m:m.data||[]})},[]);
  useEffect(()=>{load()},[load]);
  const deposit=async()=>{setBusy(true);const {data,error}=await sb.functions.invoke('verify-bep20-deposit',{body:{amount:Number(dep.amount),tx_hash:dep.tx.trim(),from_address:dep.from.trim()}});setBusy(false);
    if(error){let m=error.message;try{m=(await error.context.json()).error}catch{}return toast('error','Deposit failed',m)}
    data.status==='approved'?toast('success','Deposit credited',`+${data.amount} USDT added`):toast('warn','Deposit submitted','Pending admin review');setDep({amount:'',tx:'',from:''});load()};
  const withdraw=async()=>{const {error}=await sb.rpc('request_withdrawal',{pts:Number(wd.pts),wallet:wd.wallet.trim()});if(error)toast('error','Withdrawal failed',error.message);else toast('success','Withdrawal requested','We will process it shortly');load()};
  if(!p) return <div className="p-4 space-y-4"><div className="grid grid-cols-2 gap-3"><Sk c="h-24"/><Sk c="h-24"/></div><Sk c="h-44"/><Sk c="h-72"/><Sk c="h-52"/></div>;
  const fast=p.machines.length>0;
  return <div className="p-4 space-y-4">
    <div className="grid grid-cols-2 gap-3">
      <div className="rounded-2xl p-4 text-white bg-gradient-to-br from-indigo-600 to-blue-600 shadow-[0_14px_30px_-12px_rgba(79,70,229,.6)]"><Coins size={18} className="text-indigo-100"/><p className="text-[11px] text-indigo-100 mt-2">HNR Points</p><p className="num text-xl font-bold">{f(p.points)}</p></div>
      <div className="card p-4"><CircleDollarSign size={18} className="text-emerald-500"/><p className="lbl mt-2">USDT Balance</p><p className="num text-xl font-bold">{f(p.usdt)}</p></div></div>
    <div className="card p-4 space-y-3"><div className="flex items-center gap-3"><Ico i={Trophy} c="amber"/><div className="flex-1"><p className="font-extrabold text-sm">Top 20,000 Eligibility</p><p className="text-[11px] text-slate-400">Reward pool: 500,000 HNR</p></div>
        <Pill c={p.eligible?'green':'amber'}>{p.eligible?'Eligible':'In progress'}</Pill></div>
      {fast&&<div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-center gap-2 text-xs font-bold text-emerald-700"><Zap size={14}/>Fast-Track unlocked — machine owned</div>}
      <div><div className="flex justify-between text-xs font-semibold mb-1"><span>Mining sessions</span><span className="num">{Math.min(p.sessions_done,30)}/30</span></div><Bar v={p.sessions_done/30} c="indigo"/></div>
      <div><div className="flex justify-between text-xs font-semibold mb-1"><span>Verified referrals</span><span className="num">{Math.min(p.verified_refs,3)}/3</span></div><Bar v={p.verified_refs/3} c="emerald"/></div>
      {!fast&&<p className="text-[11px] text-slate-400 text-center">…or buy any machine ($1+) for instant Fast-Track</p>}</div>
    <div className="card p-4 space-y-3"><div className="flex items-center gap-3"><Ico i={ArrowDownToLine} c="emerald"/><p className="font-extrabold flex-1">Deposit USDT</p><Pill c="amber">BEP20 · BSC</Pill></div>
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center gap-2"><p className="num text-[11px] break-all flex-1 text-indigo-600">{addr}</p>
        <button onClick={()=>copyText(addr,'Address copied')} className="btn-soft !p-2"><Copy size={14}/></button></div>
      <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 flex gap-2 text-[11px] font-semibold text-amber-700"><AlertTriangle size={14} className="shrink-0"/>Send ONLY USDT on the BEP20 network. Other tokens/networks are lost.</div>
      <input className="input" placeholder="Your sending wallet (0x…)" value={dep.from} onChange={e=>setDep({...dep,from:e.target.value})}/>
      <input className="input num" placeholder="Amount (USDT)" type="number" value={dep.amount} onChange={e=>setDep({...dep,amount:e.target.value})}/>
      <input className="input num" placeholder="Transaction Hash (0x…)" value={dep.tx} onChange={e=>setDep({...dep,tx:e.target.value})}/>
      <button disabled={busy} onClick={deposit} className="btn-primary w-full !py-2.5 !text-sm">{busy?'Verifying…':'Submit Deposit'}</button></div>
    <div className="card p-4 space-y-3"><div className="flex items-center gap-3"><Ico i={ArrowUpFromLine} c="amber"/><p className="font-extrabold flex-1">Withdraw HNR</p>{!p.eligible&&<Pill c="slate">Locked</Pill>}</div>
      <input className="input num" type="number" placeholder="Points" value={wd.pts} onChange={e=>setWd({...wd,pts:e.target.value})}/>
      <input className="input num" placeholder="BEP20 wallet (0x…)" value={wd.wallet} onChange={e=>setWd({...wd,wallet:e.target.value})}/>
      <button disabled={!p.eligible} onClick={withdraw} className="btn-amber w-full !py-2.5 !text-sm">Request Withdrawal</button></div>
    <div className="card divide-y divide-slate-100"><p className="p-3 font-extrabold text-sm">History</p>
      {h.d.length+h.m.length+h.w.length===0&&<p className="p-5 text-center text-xs text-slate-400">No transactions yet</p>}
      {h.d.map(x=><Row key={'d'+x.id} i={ArrowDownToLine} c="emerald" t="Deposit" v={`+$${f(x.amount)}`} s={x.status}/>)}
      {h.m.map((x,i)=><Row key={'m'+i} i={Cpu} c="indigo" t={x.machines?.name} v={`−$${x.machines?.price_usdt}`} s="approved"/>)}
      {h.w.map(x=><Row key={'w'+x.id} i={ArrowUpFromLine} c="amber" t="Withdrawal" v={`${f(x.points)} pts`} s={x.status}/>)}</div></div>;
}
const Row=({i,c,t,v,s})=><div className="p-3 flex items-center gap-3"><Ico i={i} c={c} s={15}/><span className="flex-1 text-sm font-semibold">{t}</span><span className="num text-sm font-bold">{v}</span><Pill c={stat(s)}>{s==='approved'?'done':s}</Pill></div>;
