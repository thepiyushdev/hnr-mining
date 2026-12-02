import {useEffect,useState} from 'react';import '../engage.css';import {tg} from '../lib/tg';import {sfx} from '../lib/sound.js';
const subs=new Set(),COL=['#10B981','#8B5CF6','#0EA5E9','#F59E0B','#F43F5E','#14B8A6','#F97316'];
export const confettiBurst=()=>{subs.forEach(s=>s(Date.now()));try{tg?.HapticFeedback?.notificationOccurred('success')}catch{}sfx.win()};
export function ConfettiLayer(){
  const [k,setK]=useState(0);
  useEffect(()=>{subs.add(setK);return()=>subs.delete(setK)},[]);
  useEffect(()=>{if(!k)return;const t=setTimeout(()=>setK(0),2800);return()=>clearTimeout(t)},[k]);
  if(!k) return null;
  return <div key={k} className="hnr-confetti" aria-hidden>{Array.from({length:44},(_,i)=><span key={i} style={{left:`${(i*23+7)%100}%`,background:COL[i%7],width:i%3?6:9,height:i%3?10:6,'--dx':`${((i%11)-5)*18}px`,'--r':`${(i*53)%720}deg`,animationDelay:`${(i%12)*.05}s`,animationDuration:`${1.7+(i%5)*.18}s`}}/>)}</div>;
}
