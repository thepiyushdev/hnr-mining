import {useEffect,useRef,useState} from 'react';import {Disc3,Package,Users,Trophy,ArrowRight} from 'lucide-react';import '../maximal.css';
import {sb} from '../lib/supabase';import {missingRpc} from '../lib/engage.js';
/* Auto-sliding promo banners. Spin/Chest slides only appear once their RPCs exist (probed once), so it never advertises a hidden feature. */
const ALL=[
  {k:'spin',rpc:'get_spin_status',tab:'Tasks',g:'bg-g-hero-rose',I:Disc3,t:'Daily Lucky Spin',d:'3 free spins a day · win up to 500 HNR',c:'Spin now'},
  {k:'chest',rpc:'get_ad_chest',tab:'Tasks',g:'bg-g-amber',I:Package,t:'Daily Ad Chest',d:'Watch 5 ads, unlock a bonus chest',c:'Open Tasks'},
  {k:'ref',tab:'Refer',g:'bg-g-hero-violet',I:Users,t:'Invite friends',d:'+500 HNR bonus & 10% lifetime commission',c:'Get my link'},
  {k:'air',tab:'Wallet',g:'bg-g-hero',I:Trophy,t:'Top 20,000 airdrop',d:'500,000 HNR pool · planned Q1 2027',c:'Check eligibility'},
];
export default function PromoCarousel({go}){
  const [slides,setSlides]=useState(null),[idx,setIdx]=useState(0),ref=useRef(null),pause=useRef(0);
  useEffect(()=>{let live=true;
    Promise.all(ALL.map(s=>s.rpc?sb.rpc(s.rpc).then(({error})=>!missingRpc(error)):Promise.resolve(true))).then(ok=>{if(live)setSlides(ALL.filter((_,i)=>ok[i]))});
    return()=>{live=false}},[]);
  useEffect(()=>{if(!slides||slides.length<2)return;
    const t=setInterval(()=>{const el=ref.current;if(!el||Date.now()<pause.current)return;const w=el.firstChild.offsetWidth+12,n=(Math.round(el.scrollLeft/w)+1)%slides.length;el.scrollTo({left:n*w,behavior:'smooth'})},4500);
    return()=>clearInterval(t)},[slides]);
  if(!slides) return <div className="h-[116px] rounded-2xl animate-shimmer bg-[linear-gradient(90deg,#E9EEF8_25%,#F6F8FD_50%,#E9EEF8_75%)] bg-[length:200%_100%]"/>;
  const onScroll=e=>{const el=e.currentTarget,w=el.firstChild.offsetWidth+12;setIdx(Math.round(el.scrollLeft/w))};
  return <div className="space-y-2">
    <div ref={ref} onScroll={onScroll} onTouchStart={()=>{pause.current=Date.now()+9000}} className="hnr-noscroll flex gap-3 overflow-x-auto snap-x snap-mandatory -mx-4 px-4">
      {slides.map(s=>{const I=s.I;return <button key={s.k} onClick={()=>go?.(s.tab)} className={`snap-center shrink-0 w-[86%] text-left relative overflow-hidden rounded-2xl p-4 text-white ${s.g} bg-[length:220%_220%] animate-gradx active:scale-[.98] transition`}>
        <span className="absolute -right-8 -top-8 w-32 h-32 rounded-full border border-white/25"/><span className="absolute -right-2 top-6 w-16 h-16 rounded-full border border-white/20"/>
        <span className="absolute inset-y-0 w-1/3 bg-g-shine animate-sweep pointer-events-none"/>
        <span className="relative w-10 h-10 rounded-xl bg-white/25 border border-white/30 grid place-items-center animate-float"><I size={20}/></span>
        <p className="relative font-display text-[17px] font-extrabold leading-tight mt-3">{s.t}</p>
        <p className="relative text-[12px] text-white/90 mt-1">{s.d}</p>
        <span className="relative inline-flex items-center gap-1 mt-3 px-3 py-1.5 rounded-full bg-white text-[11px] font-bold text-slate-800">{s.c}<ArrowRight size={12}/></span></button>})}
    </div>
    {slides.length>1&&<div className="flex justify-center gap-1.5">{slides.map((s,i)=><span key={s.k} className={`h-1.5 rounded-full transition-all duration-300 ${i===idx?'w-5 bg-violet-500':'w-1.5 bg-slate-300'}`}/>)}</div>}
  </div>;
}
