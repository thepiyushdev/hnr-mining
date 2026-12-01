// Light Fintech system — Tailwind v3.4. Brand = institutional emerald; ink = deep slate. Legacy aliases (gold/indigo/blue -> emerald) keep older utility classes safe.
const emerald={50:'#ECFDF5',100:'#D1FAE5',200:'#A7F3D0',300:'#6EE7B7',400:'#34D399',500:'#10B981',600:'#059669',700:'#047857',800:'#065F46',900:'#064E3B'};
export default {
  content:['./index.html','./src/**/*.{js,jsx}'],
  theme:{extend:{
    fontFamily:{sans:['"Plus Jakarta Sans"','system-ui','-apple-system','sans-serif'],mono:['"JetBrains Mono"','ui-monospace','monospace']},
    colors:{
      canvas:'#F5F7F6',obsidian:'#F5F7F6',surface:'#FFFFFF',surface2:'#F8FAF9',ink:'#0F172A',muted:'#64748B',
      brand:emerald,emerald,
      gold:{DEFAULT:'#059669',soft:'#10B981',deep:'#047857'},
      indigo:{50:'#ECFDF5',100:'#D1FAE5',200:'#A7F3D0',400:'#10B981',500:'#059669',600:'#059669',700:'#047857'},
      blue:{50:'#ECFDF5',100:'#D1FAE5',400:'#10B981',500:'#059669',600:'#047857'},
      slate:{50:'#F8FAFC',100:'#F1F5F9',200:'#E2E8F0',300:'#CBD5E1',400:'#94A3B8',500:'#64748B',600:'#475569',700:'#334155',800:'#1E293B',900:'#0F172A'},
      sky:{50:'#F0F9FF',100:'#E0F2FE',200:'#BAE6FD',600:'#0284C7',700:'#0369A1'},
      rose:{50:'#FFF1F2',100:'#FFE4E6',200:'#FECDD3',400:'#FB7185',500:'#F43F5E',600:'#E11D48',700:'#BE123C'},
      purple:{50:'#F5F3FF',100:'#EDE9FE',600:'#7C3AED'},violet:{50:'#F5F3FF',100:'#EDE9FE',600:'#7C3AED'}},
    boxShadow:{
      card:'0 1px 2px rgba(15,23,42,.04),0 6px 20px -8px rgba(15,23,42,.07)',
      hero:'0 1px 2px rgba(6,95,70,.2),0 18px 36px -14px rgba(5,150,105,.45)',
      pop:'0 1px 2px rgba(15,23,42,.06),0 24px 48px -12px rgba(15,23,42,.22)',
      btn:'0 1px 0 rgba(255,255,255,.18) inset,0 2px 8px -2px rgba(5,150,105,.45)',
      core:'0 14px 30px -10px rgba(15,23,42,.18),0 2px 6px -2px rgba(15,23,42,.08),inset 0 1px 0 #fff',
      coreOn:'0 0 0 7px rgba(16,185,129,.09),0 14px 32px -10px rgba(5,150,105,.45),inset 0 1px 0 #fff',
      coreDone:'0 0 0 7px rgba(16,185,129,.14),0 16px 34px -10px rgba(5,150,105,.6),inset 0 1px 0 rgba(255,255,255,.25)'},
    keyframes:{
      slideDown:{'0%':{transform:'translateY(-130%)',opacity:'0'},'100%':{transform:'translateY(0)',opacity:'1'}},
      toastBar:{'0%':{width:'100%'},'100%':{width:'0%'}},
      pop:{'0%':{transform:'scale(.96)',opacity:'0'},'100%':{transform:'scale(1)',opacity:'1'}},
      loadBar:{'0%':{width:'4%'},'100%':{width:'92%'}},
      coinPulse:{'0%,100%':{opacity:'.8'},'50%':{opacity:'1'}},
      fade:{from:{opacity:'0'},to:{opacity:'1'}},
      shimmer:{'0%':{backgroundPosition:'200% 0'},'100%':{backgroundPosition:'-200% 0'}}},
    animation:{'slide-down':'slideDown .3s cubic-bezier(.2,.9,.3,1)','toast-bar':'toastBar 3.2s linear forwards',pop:'pop .25s ease-out','load-bar':'loadBar 1.8s ease-out forwards','coin-pulse':'coinPulse 2.4s ease-in-out infinite','spin-slow':'spin 24s linear infinite',fade:'fade .25s ease-out',shimmer:'shimmer 2.2s linear infinite'}}},
  plugins:[]};
