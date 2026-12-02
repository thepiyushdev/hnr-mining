import {useEffect,useState} from 'react';import {sb} from './supabase';
let cache=null;
export function useStats(){
  const [s,setS]=useState(cache);
  useEffect(()=>{sb.rpc('get_public_stats').then(({data})=>{if(data){cache=data;setS(data)}})},[]);
  return s;
}
