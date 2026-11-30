import {useEffect,useState,useCallback} from 'react';import {sb} from '../lib/supabase';import {useAds} from '../hooks/useAds.jsx';import {openLink} from '../lib/tg';
export default function Tasks(){
  const [tasks,setTasks]=useState([]),[done,setDone]=useState({}),[ready,setReady]=useState({}),{triggerRewardedAd,AdModal}=useAds();
  const load=useCallback(async()=>{
    const [{data:t},{data:ut}]=await Promise.all([sb.from('tasks').select('*').order('id'),sb.from('user_tasks').select('task_id,claimed_at')]);
    const m={};(ut||[]).forEach(x=>{const c=new Date(x.claimed_at).getTime();m[x.task_id]=Math.max(m[x.task_id]||0,c)});setTasks(t||[]);setDone(m)},[]);
  useEffect(()=>{load()},[load]);
  const lock=t=>{const l=done[t.id];if(!l)return false;if(t.type==='one-time')return true;return Date.now()-l<(t.type==='daily'?864e5:36e5)};
  const claim=t=>triggerRewardedAd('task',async()=>{const {error}=await sb.rpc('claim_task',{tid:t.id});if(error)alert(error.message);load()});
  const go=t=>{openLink(t.url);setReady(r=>({...r,[t.id]:'wait'}));setTimeout(()=>setReady(r=>({...r,[t.id]:'ok'})),15000)};
  const group=(title,f)=>{const l=tasks.filter(f);return l.length>0&&<div key={title}><h2 className="text-xs uppercase text-zinc-400 mb-2">{title}</h2><div className="space-y-2">{l.map(t=>
    <div key={t.id} className="glass p-3 flex items-center gap-3"><div className="flex-1"><p className="text-sm font-semibold">{t.title}</p><p className="text-xs text-zinc-400">{t.description}</p><p className="text-xs text-amber-400">+{t.reward} pts</p></div>
      {lock(t)?<span className="text-xs text-zinc-500">✓ Done</span>
       :t.url&&ready[t.id]!=='ok'?<button disabled={ready[t.id]==='wait'} onClick={()=>go(t)} className="text-xs px-3 py-1 rounded bg-white/10 disabled:opacity-40">{ready[t.id]==='wait'?'Verifying…':'Go'}</button>
       :<button onClick={()=>claim(t)} className="text-xs px-3 py-1 rounded bg-emerald-500 text-black font-semibold">Claim</button>}</div>)}</div></div>};
  return <div className="p-4 space-y-5">{AdModal}
    {group('Daily',t=>t.type==='daily'&&!t.url)}{group('Social',t=>!!t.url&&t.type!=='ad')}{group('Watch-Ad Bonus',t=>t.type==='ad')}</div>;
}
