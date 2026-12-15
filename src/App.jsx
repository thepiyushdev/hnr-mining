import {useEffect,useState} from 'react';import {Home as HomeI,ListChecks,Zap,Users,Wallet,User,Layers,Volume2,VolumeX,Gift,MessageCircle,Gem,ShieldCheck} from 'lucide-react';
import {sb} from './lib/supabase';import {tg,telegramLogin} from './lib/tg';import {Coin,Mark,Aurora,Ticker,Toaster,Celebrate,toast} from './components/ui.jsx';
import {initSound,useSound,toggleAll} from './lib/sound.js';
import Home from './pages/MiningHome.jsx';import Tasks from './pages/Tasks.jsx';import Earn from './pages/Earn.jsx';import Boost from './pages/Boost.jsx';
import Refer from './pages/ReferralHub.jsx';import WalletTab from './pages/Wallet.jsx';import Profile from './pages/Profile.jsx';import SupportModal from './components/SupportModal.jsx';import Admin from './pages/Admin.jsx';
const tabs=[['Home',HomeI,'bg-g-emerald','shadow-glow-emerald','text-emerald-600'],['Tasks',ListChecks,'bg-g-violet','shadow-glow-violet','text-violet-600'],['Cash Mode',Gift,'bg-g-hero-violet','shadow-glow-violet','text-fuchsia-600'],['Boost',Zap,'bg-g-amber','shadow-glow-amber','text-amber-600'],['Refer',Users,'bg-g-rose','shadow-glow-rose','text-rose-500'],['Wallet',Wallet,'bg-g-sky','shadow-glow-sky','text-sky-600']];
function Splash({ready}){return <div className="relative min-h-screen grid place-items-center bg-canvas p-8 overflow-hidden"><Aurora/><div className="relative z-10 flex flex-col items-center gap-7 w-full max-w-xs animate-fade">
  <Coin size={132}/><div className="text-center"><h1 className="text-[28px] font-extrabold">Hanura<span className="bg-g-hero gtext">Coin</span></h1>
  <p className="lbl mt-2">$HNR · BEP20 Cloud Mining</p></div>
  <div className="w-44 h-1 rounded-full bg-slate-200/80 overflow-hidden"><div className={`h-full rounded-full bg-g-hero ${ready?'w-full transition-all duration-300':'animate-load-bar'}`}/></div></div></div>}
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
  if(location.pathname.startsWith('/admin')) return <Admin/>;
  const [status,setStatus]=useState('loading'),[min,setMin]=useState(false),[tab,setTab]=useState('Home'),[cashBoot,setCashBoot]=useState(false),[st,setSt]=useState(null),[prof,setProf]=useState(false),[supp,setSupp]=useState(false),[devId,setDevId]=useState('1001');
  const snd=useSound();
  const login=async b=>{try{await telegramLogin(b);setStatus('ready')}catch(e){toast('error','Login failed',e.message);setStatus('fail')}};
  useEffect(()=>{tg?.ready();tg?.expand();initSound();const t=setTimeout(()=>setMin(true),1600);
    if(tg?.initData) login({initData:tg.initData,start_param:tg.initDataUnsafe?.start_param});
    else setStatus(import.meta.env.DEV?'dev':'blocked');return()=>clearTimeout(t)},[]);
  useEffect(()=>{
    const cash=tab==='Cash Mode';
    tg?.setHeaderColor?.(cash?'#050A07':'#FFFFFF');
    tg?.setBackgroundColor?.(cash?'#050A07':'#F3F6FC');
    document.querySelector('meta[name=theme-color]')?.setAttribute('content',cash?'#050A07':'#F3F6FC');
  },[tab]);
  const openTab=n=>{
    if((n==='Earn'||n==='Cash Mode')&&tab!=='Cash Mode'){
      tg?.HapticFeedback?.impactOccurred?.('medium');
      setCashBoot(true);
      setTab('Cash Mode');
      setTimeout(()=>setCashBoot(false),1350);
    } else setTab(n);
  };
  const O=<><Toaster/><Celebrate/></>;
  if(status==='loading'||!min) return <>{O}<Splash ready={status!=='loading'}/></>;
  if(status==='blocked'||status==='fail') return <>{O}<p className="text-slate-500 p-8 text-center text-sm">Please open this app from Telegram.</p></>;
  if(status==='dev') return <>{O}<div className="max-w-md mx-auto p-6"><div className="card p-5 space-y-3"><h1>Dev Browser Login</h1>
    <input value={devId} onChange={e=>setDevId(e.target.value)} className="input num"/>
    <button onClick={()=>login({dev_id:devId})} className="btn-primary w-full">Login as Telegram ID</button></div></div></>;
  if(tab==='Cash Mode') return <div className="min-h-screen bg-[#050A07] text-emerald-50">{O}{cashBoot?<CashSplash/>:<Earn onExit={()=>setTab('Home')}/>}</div>;
  const u=tg?.initDataUnsafe?.user,muted=!(snd.music||snd.sfx);
  return <div className="relative min-h-screen"><Aurora/>
   <div className="relative z-10 max-w-md mx-auto min-h-screen pb-28">{O}
    <header className="sticky top-0 z-30 bg-white/95 border-b border-slate-200/70">
      <div className="flex items-center justify-between px-4 py-2.5">
        <span className="flex items-center gap-2"><Mark size={30}/><span className="font-display text-[15px] font-extrabold tracking-tight">Hanura<span className="bg-g-hero gtext">Coin</span></span></span>
        <span className="pill border border-slate-200 bg-white text-slate-600 !text-[11px] !px-2.5 !py-1 shadow-sm"><Layers size={11} className="text-violet-500"/>Stage <span className="num bg-g-violet gtext font-bold">{st?.stage??0}</span><span className="text-slate-400">/10</span></span>
        <span className="flex items-center gap-2">
          <button onClick={toggleAll} aria-label={muted?'Unmute':'Mute'} className={`w-8 h-8 rounded-full border grid place-items-center active:scale-90 transition ${muted?'bg-slate-100 border-slate-200 text-slate-400':'bg-emerald-50 border-emerald-200 text-emerald-600'}`}>{muted?<VolumeX size={15}/>:<Volume2 size={15}/>}</button>
          <button onClick={()=>setSupp(true)} aria-label="Support" className="w-8 h-8 rounded-full bg-violet-50 border border-violet-200 text-violet-600 grid place-items-center active:scale-90 transition"><MessageCircle size={15}/></button><button onClick={()=>setProf(true)} aria-label="Profile" className="w-8 h-8 rounded-full bg-slate-100 border-2 border-white ring-1 ring-violet-200 text-slate-500 grid place-items-center overflow-hidden active:scale-90 transition">
            {u?.photo_url?<img src={u.photo_url} className="w-full h-full object-cover"/>:<User size={15}/>}</button></span>
      </div>
      <div className="border-t border-slate-100"><Ticker/></div>
    </header>
    {tab==='Home'&&<Home onState={setSt} go={openTab}/>}{tab==='Tasks'&&<Tasks goTab={openTab}/>}{tab==='Boost'&&<Boost go={openTab}/>}{tab==='Refer'&&<Refer/>}{tab==='Wallet'&&<WalletTab/>}
    {prof&&<Profile onClose={()=>setProf(false)}/>}{supp&&<SupportModal onClose={()=>setSupp(false)}/>}
    <nav className="fixed bottom-0 inset-x-0 max-w-md mx-auto z-30 grid grid-cols-6 px-1 pt-1.5 pb-[max(env(safe-area-inset-bottom),10px)] bg-white/95 border-t border-slate-200/70">
      {tabs.map(([n,I,g,gl,tx])=>{const a=tab===n;return <button key={n} onClick={()=>openTab(n)} className="relative py-1 flex flex-col items-center gap-1 text-[9.5px] font-semibold tracking-wide transition active:scale-90">
        <span className={`w-9 h-8 rounded-xl grid place-items-center transition-all duration-300 ${a?`${g} ${gl} text-white -translate-y-1.5 scale-110`:'text-slate-400'}`}><I size={19}/></span>
        <span className={`transition ${a?tx+' -translate-y-1':'text-slate-400'}`}>{n}</span></button>})}
    </nav></div></div>;
}
