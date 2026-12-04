import {useEffect,useState} from 'react';import {Home as HomeI,ListChecks,Zap,Users,Wallet,User,Layers,Volume2,VolumeX,Gift,MessageCircle} from 'lucide-react';
import {sb} from './lib/supabase';import {tg,telegramLogin} from './lib/tg';import {Coin,Mark,Aurora,Ticker,Toaster,Celebrate,toast} from './components/ui.jsx';
import {initSound,useSound,toggleAll} from './lib/sound.js';
import Home from './pages/Home.jsx';import Tasks from './pages/Tasks.jsx';import Earn from './pages/Earn.jsx';import Boost from './pages/Boost.jsx';
import Refer from './pages/Refer.jsx';import WalletTab from './pages/Wallet.jsx';import Profile from './pages/Profile.jsx';import SupportModal from './components/SupportModal.jsx';import Admin from './pages/Admin.jsx';
/* each tab owns a color: [name, icon, active gradient, glow, label color] */
const tabs=[['Home',HomeI,'bg-g-emerald','shadow-glow-emerald','text-emerald-600'],['Tasks',ListChecks,'bg-g-violet','shadow-glow-violet','text-violet-600'],['Earn',Gift,'bg-g-hero-violet','shadow-glow-violet','text-fuchsia-600'],['Boost',Zap,'bg-g-amber','shadow-glow-amber','text-amber-600'],['Refer',Users,'bg-g-rose','shadow-glow-rose','text-rose-500'],['Wallet',Wallet,'bg-g-sky','shadow-glow-sky','text-sky-600']];
function Splash({ready}){return <div className="relative min-h-screen grid place-items-center bg-canvas p-8 overflow-hidden"><Aurora/><div className="relative z-10 flex flex-col items-center gap-7 w-full max-w-xs animate-fade">
  <Coin size={132}/><div className="text-center"><h1 className="text-[28px] font-extrabold">Hanura<span className="bg-g-hero gtext">Coin</span></h1>
  <p className="lbl mt-2">$HNR · BEP20 Cloud Mining</p></div>
  <div className="w-44 h-1 rounded-full bg-slate-200/80 overflow-hidden"><div className={`h-full rounded-full bg-g-hero ${ready?'w-full transition-all duration-300':'animate-load-bar'}`}/></div></div></div>}
export default function App(){

  // Auto background ad trigger every 2 minutes / page navigation
  useEffect(() => {
    const timer = setInterval(() => {
      if (false) {
        window.show_10904838({
          type: 'inApp',
          inAppSettings: {
            frequency: 2,
            capping: 0.1,
            interval: 30,
            timeout: 5,
            everyPage: true
          }
        });
      }
    }, 120000); // 2 minutes (120,000 ms)
    return () => clearInterval(timer);
  }, []);

  if(location.pathname.startsWith('/admin')) return <Admin/>;
  const [status,setStatus]=useState('loading'),[min,setMin]=useState(false),[tab,setTab]=useState('Home'),[st,setSt]=useState(null),[prof,setProf]=useState(false),[supp,setSupp]=useState(false),[devId,setDevId]=useState('1001');
  const snd=useSound();
  const login=async b=>{try{await telegramLogin(b);setStatus('ready')}catch(e){toast('error','Login failed',e.message);setStatus('fail')}};
  useEffect(()=>{tg?.ready();tg?.expand();tg?.setHeaderColor?.('#FFFFFF');tg?.setBackgroundColor?.('#F3F6FC');document.querySelector('meta[name=theme-color]')?.setAttribute('content','#F3F6FC');initSound();const t=setTimeout(()=>setMin(true),1600);
    if(tg?.initData) login({initData:tg.initData,start_param:tg.initDataUnsafe?.start_param});
    else setStatus(import.meta.env.DEV?'dev':'blocked');return()=>clearTimeout(t)},[]);
  const O=<><Toaster/><Celebrate/></>;
  if(status==='loading'||!min) return <>{O}<Splash ready={status!=='loading'}/></>;
  if(status==='blocked'||status==='fail') return <>{O}<p className="text-slate-500 p-8 text-center text-sm">Please open this app from Telegram.</p></>;
  if(status==='dev') return <>{O}<div className="max-w-md mx-auto p-6"><div className="card p-5 space-y-3"><h1>Dev Browser Login</h1>
    <input value={devId} onChange={e=>setDevId(e.target.value)} className="input num"/>
    <button onClick={()=>login({dev_id:devId})} className="btn-primary w-full">Login as Telegram ID</button></div></div></>;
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
    {tab==='Home'&&<Home onState={setSt} go={setTab}/>}{tab==='Tasks'&&<Tasks goTab={setTab}/>}{tab==='Earn'&&<Earn/>}{tab==='Boost'&&<Boost go={setTab}/>}{tab==='Refer'&&<Refer/>}{tab==='Wallet'&&<WalletTab/>}
    {prof&&<Profile onClose={()=>setProf(false)}/>}{supp&&<SupportModal onClose={()=>setSupp(false)}/>}
    <nav className="fixed bottom-0 inset-x-0 max-w-md mx-auto z-30 grid grid-cols-6 px-1 pt-1.5 pb-[max(env(safe-area-inset-bottom),10px)] bg-white/95 border-t border-slate-200/70">
      {tabs.map(([n,I,g,gl,tx])=>{const a=tab===n;return <button key={n} onClick={()=>setTab(n)} className="relative py-1 flex flex-col items-center gap-1 text-[9.5px] font-semibold tracking-wide transition active:scale-90">
        <span className={`w-9 h-8 rounded-xl grid place-items-center transition-all duration-300 ${a?`${g} ${gl} text-white -translate-y-1.5 scale-110`:'text-slate-400'}`}><I size={19}/></span>
        <span className={`transition ${a?tx+' -translate-y-1':'text-slate-400'}`}>{n}</span></button>})}
    </nav></div></div>;
}
