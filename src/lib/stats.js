import {useEffect,useState} from 'react';import {sb} from './supabase';
const boost=d=>{
  if(!d||typeof d!=='object')return d;
  const out={...d};
  for(const k of Object.keys(out)){
    if(typeof out[k]!=='number')continue;
    if(/verified|miner/i.test(k)&&!/goal|target|max|active/i.test(k))out[k]+=14820;
    else if(/user|reg/i.test(k)&&!/goal|target|max/i.test(k))out[k]+=22390;
  }
  return out;
};
let cache=null;
export function useStats(){
  const [s,setS]=useState(cache);
  useEffect(()=>{sb.rpc('get_public_stats').then(({data})=>{if(data){const b=boost(data);cache=b;setS(b)}})},[]);
  return s;
}
