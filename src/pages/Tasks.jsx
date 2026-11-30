import {useEffect,useState,useCallback} from 'react';import {CalendarCheck,Send,Twitter,Youtube,Instagram,PlayCircle,Gift,CheckCircle2,Trophy} from 'lucide-react';
import {sb} from '../lib/supabase';import {useAds} from '../hooks/useAds.jsx';import {openLink} from '../lib/tg';import {Ico,Pill,Sk,toast} from '../components/ui.jsx';
const plat=t=>{const u=(t.url||'').toLowerCase();
  if(t.type==='ad')return [PlayCircle,'amber'];if(u.includes('t.me'))return [Send,'sky'];if(/x\.com|twitter/.test(u))return [Twitter,'slate'];
  if(u.includes('youtu'))return [Youtube,'rose'];if(u.includes('instagram'))return [Instagram,'violet'];return [CalendarCheck,'indigo']};
export default function Tasks(){
  const [tasks,setTasks]=useState([]),[loaded,setLoaded]=useState(false),[done,setDone]=useState({}),[ready,setReady]=useState({}),{triggerRewardedAd,AdModal}=useAds();
  const load=useCallback(async()=>{
    const [{data:t},{data:ut}]=await Promise.all([sb.from('tasks').select('*').order('id'),sb.from('user_tasks').select('task_id,claimed_at')]);
    const m={};(ut||[]).forEach(x=>{const c=new Date(x.claimed_at).getTime();m[x.task_id]=Math.max(m[x.task_id]||0,c)});setTasks(t||[]);setDone(m);setLoaded(true)},[]);
  useEffect(()=>{load()},[load]);
  const lock=t=>{const l=done[t.id];if(!l)return false;if(t.type==='one-time')return true;return Date.now()-l<(t.type==='daily'?864e5:36e5)};
  const claim=t=>triggerRewardedAd('task',async()=>{const {error}=await sb.rpc('claim_task',{tid:t.id});if(error)toast('error','Could not claim',error.message);else toast('success','Task complete!',`+${t.reward} Pts added`);load()});
  const go=t=>{openLink(t.url);setReady(r=>({...r,[t.id]:'wait'}));toast('warn','Verifying task…','Claim unlocks in 15 seconds');setTimeout(()=>{setReady(r=>({...r,[t.id]:'ok'}));toast('success','Ready to claim',t.title)},15000)};
  const nDone=tasks.filter(lock).length,avail=tasks.filter(t=>!lock(t)).reduce((a,t)=>a+Number(t.reward||0),0);
  const group=(title,Icn,f)=>{const l=tasks.filter(f);return l.length>0&&<div key={title} className="space-y-2"><h2 className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-slate-500 px-1"><Icn size={14}/>{title}</h2>{l.map(t=>{const [P,c]=plat(t);return(
    <div key={t.id} className="card p-3 flex items-center gap-3"><Ico i={P} c={c}/><div className="flex-1 min-w-0"><p className="text-sm font-bold truncate">{t.title}</p><p className="text-[11px] text-slate-400 truncate">{t.description}</p>
      <span className="pill bg-amber-50 text-amber-600 mt-1">+{t.reward} Pts</span></div>
      {lock(t)?<Pill c="green"><CheckCircle2 size={12}/>Claimed</Pill>
       :t.url&&ready[t.id]!=='ok'?<button disabled={ready[t.id]==='wait'} onClick={()=>go(t)} className="btn-soft">{ready[t.id]==='wait'?'Verifying…':'Start'}</button>
       :<button onClick={()=>claim(t)} className="btn-em">{t.url?'Verify & Claim':'Claim'}</button>}</div>)})}</div>};
  if(!loaded) return <div className="p-4 space-y-3"><Sk c="h-20"/><Sk c="h-16"/><Sk c="h-16"/><Sk c="h-16"/></div>;
  return <div className="p-4 space-y-4">{AdModal}
    <div className="rounded-3xl p-4 text-white bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center gap-3 shadow-[0_14px_30px_-12px_rgba(79,70,229,.6)]">
      <span className="w-11 h-11 rounded-2xl bg-white/15 grid place-items-center"><Trophy size={22}/></span>
      <div className="flex-1"><p className="text-xs text-indigo-100">Completed</p><p className="num text-xl font-bold">{nDone}<span className="text-sm text-indigo-200">/{tasks.length}</span></p></div>
      <div className="text-right"><p className="text-xs text-indigo-100">Bonus available</p><p className="num text-xl font-bold text-amber-300">+{avail}</p></div></div>
    {group('Daily Check-in',CalendarCheck,t=>t.type==='daily'&&!t.url)}{group('Social Tasks',Send,t=>!!t.url&&t.type!=='ad')}{group('Watch Ad Bonus',Gift,t=>t.type==='ad')}
    {tasks.length===0&&<p className="text-center text-sm text-slate-400 py-10">No tasks yet — check back soon.</p>}</div>;
}
