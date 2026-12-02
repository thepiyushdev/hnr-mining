import {useEffect,useState} from 'react';import {Zap} from 'lucide-react';import {Pill,Dot} from './ui.jsx';
const t2=n=>Number(n||0).toFixed(2);
/* Ticks every 300ms while a session runs — only this tiny node re-renders, not the whole Home. */
export function LiveMined({session,rate}){
  const ses=session&&session.id&&!session.claimed?session:null;
  const st=ses?new Date(ses.started_at).getTime():0,en=ses?new Date(ses.ends_at).getTime():0;
  const [n,setN]=useState(Date.now());
  useEffect(()=>{if(!ses)return;const t=setInterval(()=>{const d=Date.now();setN(Math.min(d,en));if(d>=en)clearInterval(t)},300);return()=>clearInterval(t)},[ses&&ses.id,en]);
  const prog=ses?Math.min(1,Math.max(0,(n-st)/((en-st)||1))):0;
  return <p className="num text-xl font-bold mt-0.5">{t2(rate*3*prog)}</p>;
}
export function LiveRate({rate,running}){
  return running
    ?<Pill c="green"><Dot on/><span className="num">+{t2(rate)}</span> /hr<b className="ml-1 tracking-widest">LIVE</b></Pill>
    :<Pill c="sky"><Zap size={10}/><span className="num">{t2(rate)}</span> pts/hr</Pill>;
}
