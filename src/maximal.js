// Imports the maximalism CSS and mounts two ultra-light, self-contained effects (no React, no canvas):
//  1) a field of twinkling sparkles behind the content  2) tap sparks that burst from your finger.
import './maximal.css';
const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const COL=['#10B981','#8B5CF6','#0EA5E9','#F59E0B','#F43F5E','#14B8A6'];
function mount(){
  if(reduced||document.getElementById('hnr-fx'))return;
  const d=document.createElement('div');d.id='hnr-fx';d.setAttribute('aria-hidden','true');
  for(let i=0;i<16;i++){const s=document.createElement('i');
    s.style.cssText=`left:${(i*37+11)%100}%;top:${(i*53+7)%100}%;--d:${(i%7)*.7}s;--s:${6+(i%4)*3}px;--c:${COL[i%6]}`;d.appendChild(s)}
  document.body.appendChild(d);
  let live=0,last=0;
  window.addEventListener('pointerdown',e=>{
    const t=performance.now();if(t-last<110||live>28)return;last=t;
    for(let k=0;k<7;k++){
      const p=document.createElement('span');p.className='hnr-spark';p.style.left=e.clientX+'px';p.style.top=e.clientY+'px';p.style.background=COL[(k+Math.floor(t))%6];
      document.body.appendChild(p);live++;
      const a=(Math.PI*2*k)/7+Math.random()*.6,r=26+Math.random()*26;
      p.animate([{transform:'translate(0,0) scale(1)',opacity:1},{transform:`translate(${Math.cos(a)*r}px,${Math.sin(a)*r}px) scale(.15)`,opacity:0}],{duration:520+Math.random()*180,easing:'cubic-bezier(.2,.7,.3,1)'}).onfinish=()=>{p.remove();live--};
    }
  },{passive:true,capture:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
