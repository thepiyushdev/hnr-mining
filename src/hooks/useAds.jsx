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
  const AdModal=modal?<div className="fixed inset-0 z-50 bg-black/90 grid place-items-center text-emerald-400 text-5xl">{modal}</div>:null;
  return {triggerRewardedAd,AdModal};
}
