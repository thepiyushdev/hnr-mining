import {useEffect,useState} from 'react';
import {Rocket,Users,ShieldCheck,Megaphone,Trophy,X,Flag,Gift,Route,CheckCircle2,ChevronRight} from 'lucide-react';
import {sb} from '../lib/supabase';import {Ico,Pill,Bar,Sk,Acc,f} from '../components/ui.jsx';

import {useStats} from '../lib/stats.js';
const GOAL=50000;

// ---- "Road to 50K" card (verified miners = users who completed >=1 session) ----
export function CommunityMilestone(){
  const st=useStats();
  if(!st) return <Sk c="h-36"/>;
  const v=Number(st.verified_miners||0),pct=Math.min(1,v/GOAL);
  return <div className="card p-4 space-y-3.5">
    <div className="flex items-center gap-3"><Ico i={Megaphone} c="sky"/><div className="flex-1"><p className="font-semibold text-sm leading-tight">Road to 50K miners</p><p className="text-[11px] text-slate-500 mt-0.5">Official Telegram channel unlocks at 50,000</p></div>
      <Pill c="sky"><span className="num">{(pct*100).toFixed(pct<0.1?1:0)}%</span></Pill></div>
    <Bar v={pct} h="h-2" c="sky"/>
    <div className="flex justify-between text-[11px] font-medium"><span className="num text-emerald-700 font-semibold">{f(v)} verified miners</span><span className="num text-slate-400">{f(GOAL)}</span></div>
    <p className="text-[10px] text-slate-400">{f(st.total_users)} registered users · a verified miner has claimed at least one session.</p>
  </div>;
}

// ---- phases ----
const PH=[
  {n:1,icon:Rocket,title:'Cloud Mining Launch',tag:'Stage 0',items:['512 pts/hr base mining rate','3-hour mining sessions','Refer & Earn: +500 HNR bonus + 10% lifetime commission']},
  {n:2,icon:Users,title:'Growth & Halvings',tag:'5,000 – 25,000 users',items:['Progressive halvings (Stage 1+)','Daily & partner tasks','Anti-bot verification & leaderboard']},
  {n:3,icon:ShieldCheck,title:'Community & Smart Contract',tag:'At 50,000 miners',items:['Official Telegram community channel launch — it unlocks at 50,000 verified miners so the community is real from day one','BEP20 smart contract deployment & audit']},
  {n:4,icon:Trophy,title:'Snapshot, TGE & Airdrop',tag:'Q1 2027',items:['Final airdrop eligibility snapshot','$HNR token launch (TGE)','Airdrop distribution: 500,000 HNR pool for the Top 20,000 eligible users','Exchange listing']},
];
const DOT=['bg-g-emerald shadow-glow-emerald','bg-g-sky shadow-glow-sky','bg-g-violet shadow-glow-violet','bg-g-amber shadow-glow-amber'],ICOC=['text-emerald-500','text-sky-500','text-violet-500','text-amber-500'];
const FAQ=[
  ['How does mining work?','Start a 3-hour session, then claim your HNR Points when it ends. Your hash rate depends on the current halving stage, your permanent machines and any active session boosts.'],
  ['When is the airdrop?','The airdrop is planned for Q1 2027, after the final eligibility snapshot and the $HNR token launch. Dates are targets and may change — we will announce updates in the app and bot.'],
  ['How do points become HNR?','Points convert proportionally into the 500,000 HNR mining reward pool, shared by the Top 20,000 eligible users.'],
  ['Why does the Telegram channel open at 50,000 users?','So the official channel starts with a large base of real, verified miners instead of empty or bot-filled groups. Until then, updates come through this app and the bot.'],
];

function Sheet({onClose}){
  const st=useStats();const [p,setP]=useState(null),[open,setOpen]=useState(0);
  useEffect(()=>{sb.rpc('get_profile').then(({data})=>setP(data))},[]);
  const users=Number(st?.total_users||0),vm=Number(st?.verified_miners||0);
  const live=[true,users>=5000,vm>=GOAL,false];
  return <div className="fixed inset-0 z-[60] bg-canvas overflow-y-auto animate-fade">
    <div className="max-w-md mx-auto pb-10">
      <div className="sticky top-0 z-10 flex items-center gap-3 px-4 py-3 bg-white/[0.85] backdrop-blur-xl border-b border-slate-200/80">
        <Ico i={Route} c="violet"/><div className="flex-1"><p className="font-bold leading-tight">Roadmap & Airdrop</p><p className="text-[11px] text-slate-500">Everything about HanuraCoin ($HNR)</p></div>
        <button onClick={onClose} aria-label="Close" className="btn-soft !p-2"><X size={16}/></button></div>
      <div className="p-4 space-y-4">
        <div className="relative overflow-hidden rounded-3xl p-5 text-white bg-g-hero-violet bg-[length:220%_220%] animate-gradx shadow-hero">
          <span className="absolute inset-0 opacity-[.08]" style={{backgroundImage:'repeating-linear-gradient(135deg,#fff 0 1px,transparent 1px 16px)'}}/>
          <p className="relative text-[10px] font-semibold uppercase tracking-[0.12em] text-white/80">Airdrop pool</p>
          <p className="relative num text-[34px] leading-none font-bold mt-2">500,000 <span className="text-lg text-white/90">HNR</span></p>
          <p className="relative text-xs text-white/80 mt-2">Top 20,000 eligible users · planned Q1 2027</p></div>

        <div className="card p-4 space-y-3.5"><div className="flex items-center gap-3"><Ico i={Flag}/><div className="flex-1"><p className="font-semibold text-sm leading-tight">Your airdrop eligibility</p><p className="text-[11px] text-slate-500 mt-0.5">Complete both goals — or own a machine</p></div>
            {p&&<Pill c={p.eligible?'green':'slate'}>{p.eligible?'Eligible':'In progress'}</Pill>}</div>
          {!p?<Sk c="h-24"/>:<>
            <div><div className="flex justify-between text-xs font-medium mb-1.5"><span>Mining sessions</span><span className="num font-semibold">{Math.min(p.sessions_done,30)}/30</span></div><Bar v={p.sessions_done/30}/></div>
            <div><div className="flex justify-between text-xs font-medium mb-1.5"><span>Verified referrals</span><span className="num font-semibold">{Math.min(p.verified_refs,3)}/3</span></div><Bar v={p.verified_refs/3}/></div>
            <div className={`rounded-xl p-3 text-xs font-semibold flex items-center gap-2 border ${p.machines.length?'bg-emerald-50 text-emerald-700 border-emerald-200':'bg-slate-50 text-slate-500 border-slate-200'}`}><Gift size={14}/>{p.machines.length?'Fast-Track active — you own a mining machine':'OR buy any machine ($1+) for instant Fast-Track'}</div></>}</div>

        <CommunityMilestone/>

        <h2 className="lbl px-1 !text-[11px]">Timeline</h2>
        <ol className="relative space-y-3 pl-10">
          <span className="absolute left-[17px] top-5 bottom-5 w-px bg-slate-200"/>
          {PH.map((ph,i)=>{const I=ph.icon;return <li key={ph.n} className="relative">
            <span className={`absolute -left-10 top-3.5 w-9 h-9 rounded-full grid place-items-center ring-4 ring-canvas ${live[i]?DOT[i]+' text-white':'bg-white border border-slate-200 '+ICOC[i]}`}><I size={16}/></span>
            <div className={`card p-4 space-y-2.5 ${live[i]?'!border-emerald-200':''}`}>
              <div className="flex items-center gap-2"><p className="font-semibold text-sm flex-1">Phase {ph.n} · {ph.title}</p><Pill c={live[i]?'green':'slate'}>{live[i]?'Live':'Upcoming'}</Pill></div>
              <p className="text-[11px] font-semibold text-emerald-700">{ph.tag}</p>
              <ul className="space-y-2">{ph.items.map(t=><li key={t} className="flex gap-2 text-xs text-slate-600 leading-relaxed"><CheckCircle2 size={14} className={`shrink-0 mt-0.5 ${live[i]?'text-emerald-500':'text-slate-300'}`}/>{t}</li>)}</ul></div></li>})}
        </ol>

        <h2 className="lbl px-1 !text-[11px]">FAQ</h2>
        <div className="card divide-y divide-slate-100 overflow-hidden">{FAQ.map(([q,a],i)=><div key={q}>
          <button onClick={()=>setOpen(open===i?-1:i)} className="w-full p-4 flex items-center gap-2 text-left active:bg-slate-50 transition"><span className="flex-1 text-[13px] font-semibold">{q}</span><Acc open={open===i}/></button>
          {open===i&&<p className="px-4 pb-4 text-xs text-slate-500 leading-relaxed animate-fade">{a}</p>}</div>)}</div>
        <p className="text-[10px] text-slate-400 text-center px-4">Timelines are targets, not guarantees. Token value and exchange listing are not promised.</p>
      </div></div></div>;
}

export default function RoadmapCard(){
  const [open,setOpen]=useState(false);
  return <>
    <button onClick={()=>setOpen(true)} className="card w-full p-4 flex items-center gap-3.5 text-left active:scale-[.98] transition">
      <span className="w-11 h-11 rounded-xl bg-g-violet text-white grid place-items-center shadow-glow-violet"><Route size={20}/></span>
      <div className="flex-1"><p className="font-semibold text-sm leading-tight">Roadmap & Airdrop info</p><p className="text-[11px] text-slate-500 mt-0.5">Timeline · eligibility · FAQ</p></div>
      <Pill c="violet">Q1 2027</Pill><ChevronRight size={16} className="text-slate-300"/></button>
    {open&&<Sheet onClose={()=>setOpen(false)}/>}</>;
}
