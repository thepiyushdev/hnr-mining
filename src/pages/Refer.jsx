import {useEffect,useState} from 'react';import {Copy,Share2} from 'lucide-react';import {sb} from '../lib/supabase';import {refLink,shareRef} from '../lib/tg';
export default function Refer(){
  const [p,setP]=useState(null);useEffect(()=>{sb.rpc('get_profile').then(({data})=>setP(data))},[]);
  if(!p) return null;const link=refLink(p.ref_code);
  return <div className="p-4 space-y-4">
    <div className="glass p-4 space-y-3"><p className="text-xs break-all text-emerald-300">{link}</p>
      <div className="flex gap-2"><button onClick={()=>{navigator.clipboard?.writeText(link);alert('Copied!')}} className="flex-1 py-2 rounded bg-white/10 text-sm flex justify-center gap-1"><Copy size={16}/>Copy</button>
      <button onClick={()=>shareRef(p.ref_code)} className="flex-1 py-2 rounded bg-emerald-500 text-black font-semibold text-sm flex justify-center gap-1"><Share2 size={16}/>Share</button></div></div>
    <div className="glass p-3 text-xs text-zinc-300 space-y-1"><p>✅ A referral becomes <b>Verified</b> only after your friend completes and claims their 1st 3-hour session.</p><p>🎁 Instant bonus points + 10% lifetime commission from Verified referrals only.</p></div>
    <p className="text-sm">Verified: <b className="text-emerald-400">{p.verified_refs}</b> / {p.referrals.length}</p>
    <div className="space-y-2">{p.referrals.map((r,i)=><div key={i} className="glass p-2 flex justify-between text-sm"><span>{r.name}</span>
      <span className={`text-[10px] px-2 py-0.5 rounded-full ${r.verified?'bg-emerald-500/20 text-emerald-300':'bg-amber-400/20 text-amber-300'}`}>{r.verified?'Verified':'Pending'}</span></div>)}</div></div>;
}
