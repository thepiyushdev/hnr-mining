import {useEffect,useState,useCallback} from 'react';
import {Copy,Share2,Gift,Users,BadgeCheck,Percent,Link2,Pickaxe,Coins,Trophy,CheckCircle2,Lock,DollarSign} from 'lucide-react';
import {sb} from '../lib/supabase';
import {useAds} from '../hooks/useAds.jsx';
import {refLink,shareRef} from '../lib/tg';
import {Ico,Pill,Sk,Sec,copyText,toast} from '../components/ui.jsx';

export default function Refer(){
  const [p,setP]=useState(null);
  const [ms,setMs]=useState([]);
  const [claimed,setClaimed]=useState([]);
  const [claiming,setClaiming]=useState(null);
  const {triggerRewardedAd,AdModal}=useAds();

  const load=useCallback(async()=>{
    const [{data:prof},{data:sess}]=await Promise.all([sb.rpc('get_profile'),sb.auth.getSession()]);
    if(prof) setP(prof);
    try{
      const r=await fetch('/api/ref-milestones',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({
          action:'list',
          initData:window.Telegram?.WebApp?.initData||'',
          access_token:sess?.session?.access_token||'',
        }),
      });
      const j=await r.json();
      if(j?.ok){
        setMs(j.milestones||[]);
        setClaimed(j.claimed_ids||[]);
      }
    }catch{}
  },[]);

  useEffect(()=>{load();},[load]);

  const claimMilestone=(m)=>{
    if(claiming) return;
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('medium');
    triggerRewardedAd('claim',async()=>{
      setClaiming(m.id);
      try{
        const {data:sess}=await sb.auth.getSession();
        const r=await fetch('/api/ref-milestones',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({
            action:'claim',
            milestone_id:m.id,
            initData:window.Telegram?.WebApp?.initData||'',
            access_token:sess?.session?.access_token||'',
          }),
        });
        const j=await r.json();
        if(!r.ok||!j?.ok){
          toast('error','Cannot claim',j?.error||'Try again');
        }else{
          toast('success','Reward Claimed!',`${m.badge} added to your account`);
          setClaimed(prev=>j.claimed_ids||[...prev,m.id]);
          await load();
        }
      }catch(e){
        toast('error','Network error',e.message);
      }finally{
        setClaiming(null);
      }
    });
  };

  if(!p) return <div className="p-4 space-y-3.5"><Sk c="h-52"/><Sk c="h-32"/><Sk c="h-44"/><div className="grid grid-cols-2 gap-3"><Sk c="h-20"/><Sk c="h-20"/></div></div>;
  const link=refLink(p.ref_code);
  const vRefs=Number(p.verified_refs||0);

  return <div className="p-4 space-y-3.5">{AdModal}
    {/* Hero */}
    <div className="relative overflow-hidden rounded-3xl p-5 text-white bg-g-hero-rose bg-[length:220%_220%] animate-gradx shadow-hero">
      <span className="absolute inset-0 opacity-[.08]" style={{backgroundImage:'repeating-linear-gradient(135deg,#fff 0 1px,transparent 1px 16px)'}}/>
      <span className="absolute -right-12 -top-12 w-44 h-44 rounded-full border border-white/10"/>
      <p className="relative text-[10px] font-semibold uppercase tracking-[0.12em] text-white/[0.85]">Partner &amp; Referral Program</p>
      <h2 className="relative text-xl leading-snug mt-1.5 !text-white">Invite friends.<br/>Unlock HNR &amp; real USDT.</h2>
      <div className="relative grid grid-cols-3 gap-2 mt-4">
        <div className="rounded-2xl bg-white/[0.12] border border-white/[0.15] p-2.5"><Gift size={14} className="text-white"/><p className="num text-lg font-bold mt-1.5">+500</p><p className="text-[9px] font-semibold uppercase tracking-wider text-white/[0.85]">Per invite</p></div>
        <div className="rounded-2xl bg-white/[0.12] border border-white/[0.15] p-2.5"><Percent size={14} className="text-white"/><p className="num text-lg font-bold mt-1.5">10%</p><p className="text-[9px] font-semibold uppercase tracking-wider text-white/[0.85]">Mining cut</p></div>
        <div className="rounded-2xl bg-emerald-400/25 border border-emerald-200/40 p-2.5"><DollarSign size={14} className="text-emerald-100"/><p className="num text-lg font-bold mt-1.5">20%</p><p className="text-[9px] font-semibold uppercase tracking-wider text-emerald-50">Offer Cash</p></div>
      </div>
    </div>

    {/* One-Tap Share Box */}
    <div className="card p-4 space-y-3">
      <div className="inset p-3"><p className="lbl mb-1.5 flex items-center gap-1"><Link2 size={11}/>Your referral link</p><p className="num text-[11px] break-all text-violet-700 leading-relaxed">{link}</p></div>
      <div className="grid grid-cols-2 gap-2">
        <button onClick={()=>shareRef(p.ref_code,'en')} className="btn-rose"><Share2 size={14}/>Share (EN)</button>
        <button onClick={()=>shareRef(p.ref_code,'hi')} className="btn-primary"><Share2 size={14}/>Share (Hinglish)</button>
      </div>
      <button onClick={()=>copyText(link,'Referral link copied')} className="btn-soft w-full"><Copy size={14}/>Copy Invite Link</button>
    </div>

    {/* Claimable Referral Milestones */}
    {ms.length>0&&<div className="card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <Sec i={Trophy} t="Invite Milestones" c="amber"/>
        <Pill c="violet">{vRefs} Verified</Pill>
      </div>
      <p className="text-[11px] text-slate-500 -mt-1">Friends count as Verified once they complete their first 3-hour mining session.</p>
      <div className="space-y-2.5">
        {ms.map((m)=>{
          const isClaimed=claimed.includes(m.id);
          const ready=vRefs>=m.target&&!isClaimed;
          const pct=Math.min(100,Math.round((vRefs/m.target)*100));
          return <div key={m.id} className={`rounded-2xl p-3 border transition ${ready?'bg-amber-50/70 border-amber-300':'bg-slate-50/70 border-slate-200/80'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-ink truncate">{m.target} Verified {m.target===1?'Friend':'Friends'} · <span className="text-violet-700">{m.title}</span></p>
                <p className="text-[11px] font-semibold text-emerald-700 mt-0.5">{m.badge}</p>
              </div>
              {isClaimed
                ?<span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-100 text-emerald-700 text-[11px] font-bold shrink-0"><CheckCircle2 size={13}/>Claimed</span>
                :ready
                ?<button disabled={claiming===m.id} onClick={()=>claimMilestone(m)} className="px-3 py-1.5 rounded-xl bg-g-amber text-white text-[11px] font-extrabold shadow-glow-amber active:scale-95 transition shrink-0">{claiming===m.id?'...':'Claim'}</button>
                :<span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-200/70 text-slate-500 text-[11px] font-bold shrink-0"><Lock size={11}/>{vRefs}/{m.target}</span>
              }
            </div>
            <div className="h-1.5 rounded-full bg-slate-200/80 mt-2.5 overflow-hidden">
              <div className={`h-full rounded-full transition-all duration-500 ${isClaimed?'bg-emerald-500':ready?'bg-amber-500':'bg-violet-500'}`} style={{width:`${pct}%`}}/>
            </div>
          </div>;
        })}
      </div>
    </div>}

    {/* How it works */}
    <div className="card p-4 space-y-3"><Sec i={Pickaxe} t="How it works" c="rose"/>
      {[[Share2,'Share in 1 tap','Send your link on Telegram or WhatsApp groups.'],[Pickaxe,'Friend mines or does offers','They finish 1 mining session to unlock your milestones.'],[Coins,'Earn HNR + 20% Cash','Get +500 HNR, 10% mining cut, and 20% Cash HNR on every Offerwall task they finish.']].map(([I,t,d],i)=><div key={t} className="flex items-start gap-3">
        <span className={`w-6 h-6 shrink-0 rounded-full text-white grid place-items-center num text-[11px] font-bold ${['bg-g-violet shadow-glow-violet','bg-g-amber shadow-glow-amber','bg-g-emerald shadow-glow-emerald'][i]}`}>{i+1}</span>
        <div><p className="text-[13px] font-semibold leading-tight">{t}</p><p className="text-[11px] text-slate-500 mt-0.5">{d}</p></div></div>)}</div>

    {/* Stats */}
    <div className="grid grid-cols-2 gap-3"><div className="card p-3.5 flex items-center gap-3"><Ico i={Users} c="violet"/><div><p className="num text-xl font-bold leading-none">{p.referrals.length}</p><p className="lbl mt-1.5">Total invited</p></div></div>
      <div className="card p-3.5 flex items-center gap-3"><Ico i={BadgeCheck}/><div><p className="num text-xl font-bold leading-none">{p.verified_refs}</p><p className="lbl mt-1.5">Verified</p></div></div></div>

    {/* Invited Friends List */}
    <div className="card divide-y divide-slate-100 overflow-hidden">{p.referrals.length===0&&<p className="p-6 text-center text-sm text-slate-400">No invites yet — tap Share above to unlock your first +2,500 HNR milestone.</p>}
      {p.referrals.map((r,i)=><div key={i} className="p-3.5 flex items-center gap-3"><span className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 grid place-items-center font-semibold text-sm">{(r.name||'U')[0].toUpperCase()}</span>
        <span className="flex-1 text-sm font-medium truncate">{r.name}</span><Pill c={r.verified?'green':'amber'}>{r.verified?'Verified':'Pending'}</Pill></div>)}</div>
  </div>;
}
