// Zero-asset audio: synthesized SFX + generative ambient music via Web Audio (no files, no network, tiny).
import {useEffect,useState} from 'react';
export const MUSIC_DEFAULT_ON=true;           // set false to start muted
const KEY='hnr_sound_v1';
let st={music:MUSIC_DEFAULT_ON,sfx:true};
try{st={...st,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch{}
const subs=new Set();const emit=()=>subs.forEach(s=>s({...st}));
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch{}};
let ctx=null,master,musicBus,sfxBus,timer=null,step=0,started=false;
const ensure=()=>{
  if(ctx) return ctx;
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC) return null;
  ctx=new AC();master=ctx.createGain();master.gain.value=.9;master.connect(ctx.destination);
  musicBus=ctx.createGain();musicBus.gain.value=0;musicBus.connect(master);
  sfxBus=ctx.createGain();sfxBus.gain.value=.55;sfxBus.connect(master);return ctx;
};
function tone(f,{t=0,d=.14,g=.2,type='sine',to=0,bus=sfxBus,a=.006,lp=0}={}){
  if(!ctx||!bus) return;const t0=ctx.currentTime+t,o=ctx.createOscillator(),e=ctx.createGain();
  o.type=type;o.frequency.setValueAtTime(f,t0);if(to)o.frequency.exponentialRampToValueAtTime(to,t0+d);
  e.gain.setValueAtTime(.0001,t0);e.gain.exponentialRampToValueAtTime(g,t0+a);e.gain.exponentialRampToValueAtTime(.0001,t0+d);
  let n=o;if(lp){const fl=ctx.createBiquadFilter();fl.type='lowpass';fl.frequency.value=lp;o.connect(fl);n=fl}
  n.connect(e);e.connect(bus);o.start(t0);o.stop(t0+d+.05);
}
const on=()=>st.sfx&&ensure()&&ctx.state!=='suspended';
export const sfx={
  tick:()=>on()&&tone(1100,{d:.04,g:.05,type:'triangle'}),
  success:()=>{if(!on())return;[523.25,659.25,783.99].forEach((f,i)=>tone(f,{t:i*.07,d:.22,g:.16,type:'triangle'}))},
  error:()=>{if(!on())return;tone(196,{d:.18,g:.14,type:'triangle'});tone(147,{t:.12,d:.26,g:.14,type:'triangle'})},
  start:()=>{if(!on())return;tone(196,{d:.5,to:784,g:.14,type:'sine'});tone(392,{t:.2,d:.4,to:1175,g:.08,type:'triangle'})},
  coin:()=>{if(!on())return;tone(988,{d:.09,g:.18,type:'square',lp:3500});tone(1319,{t:.08,d:.35,g:.18,type:'square',lp:3500})},
  win:()=>{if(!on())return;[523.25,659.25,783.99,1046.5].forEach((f,i)=>tone(f,{t:i*.09,d:.5,g:.15,type:'triangle'}));[1568,2093,2637].forEach((f,i)=>tone(f,{t:.32+i*.07,d:.3,g:.06,type:'sine'}))},
};
// ---- generative ambient loop: Am - F - C - G, soft pad + arpeggio + bass ----
const CH=[{b:110,t:[220,261.63,329.63]},{b:87.31,t:[174.61,220,261.63]},{b:130.81,t:[261.63,329.63,392]},{b:98,t:[196,246.94,293.66]}];
const ARP=[0,1,2,1,2,1,0,1];
function beat(){
  if(!ctx||ctx.state==='suspended') return;
  const bar=Math.floor(step/8)%4,i=step%8,c=CH[bar];
  if(i===0){c.t.forEach(f=>tone(f,{d:2.9,g:.07,a:.7,type:'sine',bus:musicBus}));tone(c.b,{d:1.4,g:.16,a:.02,type:'sine',bus:musicBus})}
  if(i===4) tone(c.b,{d:.9,g:.1,a:.02,type:'sine',bus:musicBus});
  tone(c.t[ARP[i]]*2*(Math.random()<.18?2:1),{d:.55,g:.05,a:.01,type:'triangle',bus:musicBus,lp:2600});
  step++;
}
function musicOn(){if(!ensure()||timer) return;ctx.resume?.();musicBus.gain.cancelScheduledValues(ctx.currentTime);musicBus.gain.linearRampToValueAtTime(.55,ctx.currentTime+1.2);timer=setInterval(beat,330)}
function musicOff(){if(timer){clearInterval(timer);timer=null}if(ctx&&musicBus){musicBus.gain.cancelScheduledValues(ctx.currentTime);musicBus.gain.linearRampToValueAtTime(0,ctx.currentTime+.4)}}
export const setMusic=v=>{st.music=v;save();emit();v?(started&&musicOn()):musicOff()};
export const setSfx=v=>{st.sfx=v;save();emit()};
export const toggleAll=()=>{const v=!(st.music||st.sfx);st.music=v;st.sfx=v;save();emit();v?(started&&musicOn()):musicOff()};
export function initSound(){
  const unlock=()=>{started=true;if(ensure()){ctx.resume?.();if(st.music)musicOn()}};
  window.addEventListener('pointerdown',unlock,{once:true,capture:true});
  document.addEventListener('click',e=>{if(e.target.closest?.('button,a,[role=button]'))sfx.tick()},true);
  document.addEventListener('visibilitychange',()=>{if(!ctx)return;if(document.hidden)ctx.suspend?.();else if(started)ctx.resume?.()});
}
export function useSound(){
  const [s,setS]=useState({...st});useEffect(()=>{subs.add(setS);return()=>subs.delete(setS)},[]);return s;
}
