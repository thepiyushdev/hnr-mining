import {useEffect,useState,useCallback} from 'react';import {Copy,Check,Coins,CircleDollarSign,Trophy,Zap,Info,ArrowDownToLine,ArrowUpFromLine,Cpu,Circle,Lock} from 'lucide-react';
const WITHDRAWALS_OPEN=false;
import {sb} from '../lib/supabase';import {Ico,Pill,Bar,stat,f,Sk,toast,copyText} from '../components/ui.jsx';
export default function Wallet(){
  const [p,setP]=useState(null),[addr,setAddr]=useState(''),[h,setH]=useState({d:[],w:[],m:[]}),[dep,setDep]=useState({amount:'',tx:'',from:''}),[wd,setWd]=useState({pts:'',wallet:''}),[busy,setBusy]=useState(false),[seg,setSeg]=useState('deposit');
  const load=useCallback(async()=>{
    const [a,b,d,w,m]=await Promise.all([sb.rpc('get_profile'),sb.rpc('get_deposit_address'),sb.from('deposits').select('*').order('id',{ascending:false}),sb.from('withdrawals').select('*').order('id',{ascending:false}),sb.from('user_machines').select('bought_at,machines(name,price_usdt)').order('id',{ascending:false})]);
    setP(a.data);setAddr(b.data||'');setH({d:d.data||[],w:w.data||[],m:m.data||[]})},[]);
  useEffect(()=>{load()},[load]);
  const deposit=async()=>{setBusy(true);const {data,error}=await sb.functions.invoke('verify-bep20-deposit',{body:{amount:Number(dep.amount),tx_hash:dep.tx.trim(),from_address:dep.from.trim()}});setBusy(false);
    if(error){let m=error.message;try{m=(await error.context.json()).error}catch{}return toast('error','Deposit failed',m)}
    data.status==='approved'?toast('success','Deposit credited',`+${data.amount} USDT added`):toast('warn','Deposit submitted','Pending admin review');setDep({amount:'',tx:'',from:''});load()};
  const withdraw=async()=>{const {error}=await sb.rpc('request_withdrawal',{pts:Number(wd.pts),wallet:wd.wallet.trim()});if(error)toast('error','Withdrawal failed',error.message);else toast('success','Withdrawal requested','We will process it shortly');load()};
  if(!p) return <div className="p-4 space-y-3.5"><Sk c="h-36"/><Sk c="h-48"/><Sk c="h-80"/><Sk c="h-52"/></div>;
  const fast=p.machines.length>0;
  const Row=({i,t,v,s,sub})=><div className="p-3.5 flex items-center gap-3"><Ico i={i} s={16} c={i===ArrowDownToLine?'emerald':i===Cpu?'violet':'amber'}/><div className="flex-1 min-w-0"><p className="text-[13px] font-semibold truncate">{t}</p>{sub&&<p className="text-[10px] text-slate-400 mt-0.5">{sub}</p>}</div><span className="num text-[13px] font-bold">{v}</span><Pill c={stat(s)}>{s==='approved'?'done':s}</Pill></div>;
  return <div className="p-4 space-y-3.5">
    {/* Balance summary */}
    <div className="hero-emerald relative overflow-hidden rounded-[26px] p-5 text-white">
      <span className="pointer-events-none absolute -top-10 -right-10 w-40 h-40 rounded-full bg-amber-400/20 blur-3xl" />
      <div className="relative z-10 flex items-center gap-3.5">
        <div className="flex-1 min-w-0">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-300/40 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-200">
            Vault Balance
          </span>
          <div className="grid grid-cols-2 gap-3 mt-3">
            <div>
              <p className="flex items-center gap-1 text-[10.5px] font-bold text-emerald-200/75"><Coins size={12} className="text-[#B5F24A]"/>HNR</p>
              <p className="num text-[22px] leading-none font-black text-white mt-1.5">{f(p.points)}</p>
            </div>
            <div className="border-l border-amber-300/20 pl-3">
              <p className="flex items-center gap-1 text-[10.5px] font-bold text-amber-200/80"><CircleDollarSign size={12} className="text-amber-300"/>USDT</p>
              <p className="num text-[22px] leading-none font-black text-amber-300 mt-1.5">{f(p.usdt)}</p>
            </div>
          </div>
        </div>
        <div className="w-[104px] shrink-0 rounded-2xl overflow-hidden border border-amber-300/30 bg-[#052113] aspect-[4/3] shadow-lg">
          <img src="/ui/wallet.png" alt="Vault" className="w-full h-full object-cover" />
        </div>
      </div>
    </div>
    {/* Eligibility */}
    <div className="card p-4 space-y-3.5"><div className="flex items-center gap-3"><Ico i={Trophy} c="amber"/><div className="flex-1"><p className="font-semibold text-sm leading-tight">Top 20,000 eligibility</p><p className="text-[11px] text-slate-500 mt-0.5">Reward pool: 500,000 HNR</p></div>
        <Pill c={p.eligible?'green':'slate'}>{p.eligible?'Eligible':'In progress'}</Pill></div>
      {fast&&<div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-center gap-2 text-xs font-semibold text-emerald-700"><Zap size={14}/>Fast-Track unlocked — machine owned</div>}
      <div><div className="flex justify-between text-xs font-medium mb-1.5"><span>Mining sessions</span><span className="num font-semibold">{Math.min(p.sessions_done,30)}/30</span></div><Bar v={p.sessions_done/30}/></div>
      <div><div className="flex justify-between text-xs font-medium mb-1.5"><span>Verified referrals</span><span className="num font-semibold">{Math.min(p.verified_refs,3)}/3</span></div><Bar v={p.verified_refs/3} c="violet"/></div>
      {!fast&&<p className="text-[11px] text-slate-400 text-center">…or buy any machine ($1+) for instant Fast-Track</p>}</div>
    {/* Deposit / Withdraw */}
    <div className="card p-4 space-y-4">
      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100">{[['deposit','Deposit',ArrowDownToLine],['withdraw','Withdraw',ArrowUpFromLine]].map(([k,l,I])=><button key={k} onClick={()=>setSeg(k)} className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${seg===k?'bg-white text-ink shadow-sm':'text-slate-500'}`}><I size={14}/>{l}</button>)}</div>
      {seg==='deposit'?<>
        <div className="flex items-center justify-between"><p className="font-semibold text-sm">Deposit USDT</p><Pill c="slate">BEP20 · BSC</Pill></div>
        <div className="inset p-3 flex items-center gap-2"><p className="num text-[11px] break-all flex-1 text-emerald-700">{addr}</p>
          <button onClick={()=>copyText(addr,'Address copied')} aria-label="Copy address" className="btn-soft !p-2"><Copy size={14}/></button></div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 flex gap-2 text-[11px] font-medium text-slate-600"><Info size={14} className="shrink-0 mt-px text-slate-400"/>Send ONLY USDT on the BEP20 network. Other tokens or networks cannot be recovered.</div>
        <input className="input" placeholder="Your sending wallet (0x…)" value={dep.from} onChange={e=>setDep({...dep,from:e.target.value})}/>
        <input className="input num" placeholder="Amount (USDT)" type="number" value={dep.amount} onChange={e=>setDep({...dep,amount:e.target.value})}/>
        <input className="input num" placeholder="Transaction hash (0x…)" value={dep.tx} onChange={e=>setDep({...dep,tx:e.target.value})}/>
        <button disabled={busy} onClick={deposit} className="btn-primary w-full !py-3">{busy?'Verifying…':'Submit deposit'}</button></>
      :<>
        <div className="flex items-center justify-between"><p className="font-semibold text-sm">Withdraw HNR</p><Pill c={WITHDRAWALS_OPEN&&p.eligible?'green':'amber'}>{!WITHDRAWALS_OPEN?'Opens Q1 2027':p.eligible?'Unlocked':'Locked'}</Pill></div>
        <input disabled={!WITHDRAWALS_OPEN} className="input num disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed" type="number" placeholder="Points" value={wd.pts} onChange={e=>setWd({...wd,pts:e.target.value})}/>
        <input disabled={!WITHDRAWALS_OPEN} className="input num disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed" placeholder="BEP20 wallet (0x…)" value={wd.wallet} onChange={e=>setWd({...wd,wallet:e.target.value})}/>
        <button disabled={!WITHDRAWALS_OPEN||!p.eligible} onClick={withdraw} className="btn-violet w-full !py-3">{WITHDRAWALS_OPEN?'Request withdrawal':<><Lock size={14}/>Withdrawals open in Q1 2027</>}</button>
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 flex gap-2 text-[11px] font-medium text-amber-800"><Info size={14} className="shrink-0 mt-px text-amber-600"/><span>{WITHDRAWALS_OPEN?'Withdrawals unlock once you meet eligibility requirements.':'HNR withdrawals are currently locked and will open in Q1 2027 after the official token launch. Keep mining and stay eligible for the airdrop.'}</span></div></>}
    </div>
    {/* History */}
    <div className="card divide-y divide-slate-100 overflow-hidden"><p className="p-3.5 font-semibold text-sm">Transaction history</p>
      {h.d.length+h.m.length+h.w.length===0&&<p className="p-6 text-center text-xs text-slate-400">No transactions yet</p>}
      {h.d.map(x=><Row key={'d'+x.id} i={ArrowDownToLine} t="Deposit" v={`+$${f(x.amount)}`} s={x.status}/>)}
      {h.m.map((x,i)=><Row key={'m'+i} i={Cpu} t={x.machines?.name} sub="Machine purchase" v={`−$${x.machines?.price_usdt}`} s="approved"/>)}
      {h.w.map(x=><Row key={'w'+x.id} i={ArrowUpFromLine} t="Withdrawal" v={`${f(x.points)} pts`} s={x.status}/>)}</div></div>;
}
