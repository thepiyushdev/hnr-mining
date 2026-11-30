import {useEffect,useState,useCallback} from 'react';import {sb} from '../lib/supabase';
let cfg=null;
// actionType: start | claim | time_boost | coin_boost | task
export function useAds(){
  const [modal,setModal]=useState(null);
  useEffect(()=>{sb.from('ad_settings').select('*').limit(1).single().then(({data})=>{cfg=data})},[]);
  const triggerRewardedAd=useCallback((actionType,onComplete)=>{
    if(!cfg||!cfg.ads_enabled||!cfg['ad_on_'+actionType]) return onComplete();
    const real=cfg.zone_id&&typeof window[`show_${cfg.zone_id}`]==='function';
    if(real) return window[`show_${cfg.zone_id}`]().then(onComplete).catch(()=>{});
    setModal(3);let n=3;const t=setInterval(()=>{n--;setModal(n);if(n<=0){clearInterval(t);setModal(null);onComplete()}},1000);
  },[]);
  const AdModal=modal?<div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm grid place-items-center"><div className="card p-8 text-center space-y-2">
    <p className="lbl uppercase tracking-wider">Sponsored</p><p className="num text-5xl font-bold text-indigo-600">{modal}</p><p className="text-xs text-slate-500">Reward unlocks after the ad…</p></div></div>:null;
  return {triggerRewardedAd,AdModal};
}
