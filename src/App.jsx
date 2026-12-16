import {useEffect,useState} from 'react';
import {Home as HomeI,Gift,Gamepad2,Wallet,LayoutGrid,User,Layers,Volume2,VolumeX,Gem,ShieldCheck,ChevronLeft} from 'lucide-react';
import {sb} from './lib/supabase';
import {tg,telegramLogin} from './lib/tg';
import {Coin,Mark,Ticker,Toaster,Celebrate,toast} from './components/ui.jsx';
import {initSound,useSound,toggleAll} from './lib/sound.js';
import Home from './pages/MiningHome.jsx';
import Tasks from './pages/Tasks.jsx';
import Earn from './pages/Earn.jsx';
import Boost from './pages/Boost.jsx';
import Refer from './pages/ReferralHub.jsx';
import WalletTab from './pages/Wallet.jsx';
import Profile from './pages/Profile.jsx';
import Games,{PlayCoinsCard} from './pages/Games.jsx';
import More from './pages/More.jsx';
import SupportModal from './components/SupportModal.jsx';
import Admin from './pages/Admin.jsx';

/* Bottom navigation: 5 main tabs. Tasks / Boost / Refer are still real routes (go('Tasks') etc.
   keep working) but live under "More", so the nav highlights More while they are open.
   [label, icon, active gradient, glow colour] */
const NAV=[
  ['Home',HomeI,'from-emerald-400 to-lime-300','rgba(52,211,153,.55)'],
  ['Cash Mode',Gift,'from-amber-300 to-orange-400','rgba(251,191,36,.5)'],
  ['Games',Gamepad2,'from-fuchsia-400 to-violet-500','rgba(192,132,252,.55)'],
  ['Wallet',Wallet,'from-sky-300 to-cyan-400','rgba(56,189,248,.5)'],
  ['More',LayoutGrid,'from-slate-100 to-emerald-200','rgba(167,243,208,.35)'],
];
const SUB=['Tasks','Boost','Refer'];
const KNOWN=['Home','Cash Mode','Games','Wallet','More',...SUB];

function Splash({ready}){return <div className="app-bg relative min-h-screen grid place-items-center p-8 overflow-hidden text-emerald-50"><div className="relative z-10 flex flex-col items-center gap-7 w-full max-w-xs animate-fade">
  <Coin size={132}/><div className="text-center"><h1 className="text-[28px] font-extrabold">Hanura<span className="bg-g-hero gtext">Coin</span></h1>
  <p className="lbl mt-2">$HNR · BEP20 Cloud Mining</p></div>
  <div className="w-44 h-1 rounded-full bg-emerald-950 overflow-hidden"><div className={`h-full rounded-full bg-g-hero ${ready?'w-full transition-all duration-300':'animate-load-bar'}`}/></div></div></div>}

function CashSplash(){
  const [pct,setPct]=useState(12);
  useEffect(()=>{
    const t1=setTimeout(()=>setPct(58),220);
    const t2=setTimeout(()=>setPct(92),680);
    const t3=setTimeout(()=>setPct(100),1050);
    return()=>{clearTimeout(t1);clearTimeout(t2);clearTimeout(t3)};
  },[]);
  return <div className="relative min-h-screen grid place-items-center p-8 overflow-hidden text-emerald-50" style={{backgroundColor:'#050A07',backgroundImage:'radial-gradient(circle at 50% 35%, rgba(16,185,129,0.28), transparent 55%), linear-gradient(rgba(16,185,129,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(16,185,129,0.05) 1px, transparent 1px)',backgroundSize:'100% 100%, 24px 24px, 24px 24px'}}>
    <div className="relative z-10 flex flex-col items-center gap-6 w-full max-w-xs animate-fade">
      <div className="relative">
        <span className="absolute -inset-4 rounded-3xl bg-emerald-500/30 blur-2xl animate-pulse"/>
        <div className="relative w-24 h-24 rounded-3xl bg-gradient-to-br from-emerald-500 via-lime-400 to-emerald-600 text-[#050A07] grid place-items-center shadow-[0_0_40px_rgba(16,185,129,0.65)] border-2 border-lime-200/70">
          <Gem size={46} strokeWidth={2.4}/>
        </div>
      </div>
      <div className="text-center space-y-1.5">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-[10px] font-black uppercase tracking-[0.2em] text-lime-300">
          <span className="w-1.5 h-1.5 rounded-full bg-lime-400 animate-ping"/> Switching Mode
        </span>
        <h1 className="font-display text-3xl font-black tracking-wider uppercase text-white pt-1">CASH<span className="text-lime-400">MODE</span></h1>
        <p className="text-[11px] font-semibold text-emerald-300/75">UPI · Play Store · BEP-20 Instant Vault</p>
      </div>
      <div className="w-52 space-y-2">
        <div className="h-1.5 rounded-full bg-emerald-950 border border-emerald-500/35 overflow-hidden">
          <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-lime-300 to-emerald-400 transition-all duration-500 ease-out" style={{width:`${pct}%`}}/>
        </div>
        <p className="text-[10px] text-center font-bold text-emerald-400/70 tracking-wider uppercase flex items-center justify-center gap-1">
          <ShieldCheck size={12} className="text-lime-400"/> {pct<60?'Booting Cash Engine…':pct<95?'Loading Mega Offers…':'Vault Ready!'}
        </p>
      </div>
    </div>
  </div>;
}

export default function App(){
  // Admin keeps its original light look: .theme-light restores the light design tokens for that route only.
  if(location.pathname.startsWith('/admin')) return <div className="theme-light min-h-screen"><Admin/></div>;
  const [status,setStatus]=useState('loading'),[min,setMin]=useState(false),[tab,setTab]=useState('Home'),[cashBoot,setCashBoot]=useState(false),[st,setSt]=useState(null),[prof,setProf]=useState(false),[supp,setSupp]=useState(false),[devId,setDevId]=useState('1001');
  const snd=useSound();
  const login=async b=>{try{await telegramLogin(b);setStatus('ready')}catch(e){toast('error','Login failed',e.message);setStatus('fail')}};
  useEffect(()=>{tg?.ready();tg?.expand();initSound();const t=setTimeout(()=>setMin(true),1600);
    if(tg?.initData) login({initData:tg.initData,start_param:tg.initDataUnsafe?.start_param});
    else setStatus(import.meta.env.DEV?'dev':'blocked');return()=>clearTimeout(t)},[]);
  useEffect(()=>{
    const hdr=tab==='Cash Mode'?'#050A07':'#07110B';
    tg?.setHeaderColor?.(hdr);
    tg?.setBackgroundColor?.('#050A07');
    document.querySelector('meta[name=theme-color]')?.setAttribute('content',hdr);
  },[tab]);

  /* One router for the whole app. Old names keep working:
     go('Earn') / go('Cash Mode') -> Cash Mode (with its boot splash), go('Tasks'|'Boost'|'Refer') -> that page,
     go('Profile') / go('Support') -> their popups, anything unknown -> Home. */
  const openTab=n=>{
    if(n==='Earn'||n==='Cash Mode'){
      if(tab==='Cash Mode') return;
      tg?.HapticFeedback?.impactOccurred?.('medium');
      setCashBoot(true);setTab('Cash Mode');
      setTimeout(()=>setCashBoot(false),1350);
      return;
    }
    if(n==='Profile') return setProf(true);
    if(n==='Support') return setSupp(true);
    window.scrollTo?.(0,0);
    setTab(KNOWN.includes(n)?n:'Home');
  };

  const O=<><Toaster/><Celebrate/></>;
  const plain=c=><div className="app-dark app-bg min-h-screen text-emerald-50">{O}{c}</div>;
  if(status==='loading'||!min) return <>{O}<Splash ready={status!=='loading'}/></>;
  if(status==='blocked'||status==='fail') return plain(<p className="text-slate-500 p-8 text-center text-sm">Please open this app from Telegram.</p>);
  if(status==='dev') return plain(<div className="max-w-md mx-auto p-6"><div className="card p-5 space-y-3"><h1>Dev Browser Login</h1>
    <input value={devId} onChange={e=>setDevId(e.target.value)} className="input num"/>
    <button onClick={()=>login({dev_id:devId})} className="btn-primary w-full">Login as Telegram ID</button></div></div>);
  if(tab==='Cash Mode') return <div className="min-h-screen bg-[#050A07] text-emerald-50">{O}{cashBoot?<CashSplash/>:<Earn onExit={()=>setTab('Home')}/>}</div>;

  const u=tg?.initDataUnsafe?.user,muted=!(snd.music||snd.sfx),navKey=SUB.includes(tab)?'More':tab;
  return <div className="app-dark app-bg relative min-h-screen">
   <div className="relative z-10 max-w-md mx-auto min-h-screen pb-28">{O}
    <header className="sticky top-0 z-30 bg-[#07110B]/95 backdrop-blur border-b border-emerald-500/15">
      <div className="flex items-center justify-between px-4 py-2.5">
        <span className="flex items-center gap-2"><Mark size={30}/><span className="font-display text-[16px] font-extrabold tracking-tight text-white">Hanura<span className="bg-g-hero gtext">Coin</span></span></span>
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-100"><Layers size={11} className="text-lime-300"/>Stage <span className="num font-bold text-lime-300">{st?.stage??0}</span><span className="text-emerald-200/50">/10</span></span>
        <span className="flex items-center gap-2">
          <button onClick={toggleAll} aria-label={muted?'Unmute':'Mute'} className={`w-9 h-9 rounded-full border grid place-items-center active:scale-90 transition ${muted?'bg-white/5 border-white/10 text-emerald-200/50':'bg-emerald-500/15 border-emerald-400/40 text-lime-300'}`}>{muted?<VolumeX size={16}/>:<Volume2 size={16}/>}</button>
          <button onClick={()=>setProf(true)} aria-label="Profile" className="w-9 h-9 rounded-full bg-white/5 border border-emerald-400/30 text-emerald-100 grid place-items-center overflow-hidden active:scale-90 transition">
            {u?.photo_url?<img src={u.photo_url} className="w-full h-full object-cover"/>:<User size={16}/>}</button></span>
      </div>
      <div className="border-t border-emerald-500/10"><Ticker/></div>
    </header>

    {SUB.includes(tab)&&<div className="px-4 pt-3"><button onClick={()=>setTab('More')} className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/10 pl-2 pr-3 py-1.5 text-[12px] font-bold text-emerald-100 active:scale-95 transition"><ChevronLeft size={15}/>More</button></div>}

    {tab==='Home'&&<Home onState={setSt} go={openTab}/>}
    {tab==='Games'&&<Games/>}
    {tab==='Wallet'&&<><PlayCoinsCard go={openTab}/><WalletTab/></>}
    {tab==='More'&&<More go={openTab}/>}
    {tab==='Tasks'&&<Tasks goTab={openTab}/>}{tab==='Boost'&&<Boost go={openTab}/>}{tab==='Refer'&&<Refer/>}
    {prof&&<Profile onClose={()=>setProf(false)}/>}{supp&&<SupportModal onClose={()=>setSupp(false)}/>}

    <nav aria-label="Main" className="fixed bottom-0 inset-x-0 max-w-md mx-auto z-30 grid grid-cols-5 px-1 pt-1.5 pb-[max(env(safe-area-inset-bottom),10px)] bg-[#07110B]/95 backdrop-blur border-t border-emerald-500/20">
      {NAV.map(([n,I,grad,glow])=>{const a=navKey===n;return <button key={n} onClick={()=>openTab(n)} aria-current={a?'page':undefined} className="relative min-h-[56px] py-1 flex flex-col items-center justify-center gap-1 text-[10.5px] font-bold tracking-wide transition active:scale-90">
        <span className={`w-11 h-8 rounded-2xl grid place-items-center transition-all duration-300 ${a?`bg-gradient-to-br ${grad} text-[#06150D] -translate-y-1 scale-110`:'text-[#8FA89B]'}`} style={a?{boxShadow:`0 8px 20px -6px ${glow}`}:undefined}><I size={20} strokeWidth={a?2.6:2}/></span>
        <span className={a?'text-white':'text-[#8FA89B]'}>{n}</span></button>})}
    </nav></div></div>;
}
