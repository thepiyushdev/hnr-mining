export default {content:['./index.html','./src/**/*.{js,jsx}'],theme:{extend:{
fontFamily:{sans:['"Plus Jakarta Sans"','system-ui','sans-serif'],mono:['"JetBrains Mono"','ui-monospace','monospace']},
colors:{canvas:'#F4F6FB',obsidian:'#F4F6FB'},
boxShadow:{card:'0 1px 2px rgba(15,23,42,.04),0 8px 24px -10px rgba(15,23,42,.10)',core:'0 20px 50px -12px rgba(79,70,229,.45),inset 0 -8px 16px rgba(0,0,0,.12),inset 0 6px 12px rgba(255,255,255,.35)',coreOn:'0 20px 55px -10px rgba(16,185,129,.55),inset 0 -8px 16px rgba(0,0,0,.12),inset 0 6px 12px rgba(255,255,255,.35)'},
keyframes:{slideDown:{'0%':{transform:'translateY(-130%)',opacity:'0'},'100%':{transform:'translateY(0)',opacity:'1'}},
toastBar:{'0%':{width:'100%'},'100%':{width:'0%'}},
pop:{'0%':{transform:'scale(.8)',opacity:'0'},'60%':{transform:'scale(1.04)'},'100%':{transform:'scale(1)',opacity:'1'}},
loadBar:{'0%':{width:'4%'},'100%':{width:'92%'}},
coinPulse:{'0%,100%':{transform:'scale(1)'},'50%':{transform:'scale(1.07)'}},
confetti:{'0%':{transform:'translateY(-20px) rotate(0deg)',opacity:'1'},'100%':{transform:'translateY(300px) rotate(360deg)',opacity:'0'}},
fade:{from:{opacity:'0'},to:{opacity:'1'}}},
animation:{'slide-down':'slideDown .35s cubic-bezier(.2,.9,.3,1.1)','toast-bar':'toastBar 3.2s linear forwards','pop':'pop .4s ease-out','load-bar':'loadBar 1.8s ease-out forwards','coin-pulse':'coinPulse 1.8s ease-in-out infinite','spin-slow':'spin 6s linear infinite','confetti':'confetti 1.6s ease-in forwards','fade':'fade .25s ease-out'}}},plugins:[]}
