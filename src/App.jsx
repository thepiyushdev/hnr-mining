import {useEffect,useState} from 'react';import {Home as HomeI,ListChecks,Zap,Users,Wallet,User,Layers} from 'lucide-react';
import {sb} from './lib/supabase';import {tg,telegramLogin} from './lib/tg';import {Coin,Mark,Toaster,Celebrate,toast} from './components/ui.jsx';
import Home from './pages/Home.jsx';import Tasks from './pages/Tasks.jsx';import Boost from './pages/Boost.jsx';
import Refer from './pages/Refer.jsx';import WalletTab from './pages/Wallet.jsx';import Profile from './pages/Profile.jsx';import Admin from './pages/Admin.jsx';
const tabs=[['Home',HomeI],['Tasks',ListChecks],['Boost',Zap],['Refer',Users],['Wallet',Wallet]];
function Splash({ready}){return <div className="min-h-screen grid place-items-center bg-canvas p-8"><div className="flex flex-col items-center gap-6 w-full max-w-xs animate-fade">
  <Coin size={128}/><div className="text-center"><h1 className="text-2xl">HanuraCoin <span className="text-emerald-600">$HNR</span></h1>
  <p className="lbl mt-2">BEP20 Cloud Mining · 10M Supply</p></div>
  <div className="w-40 h-0.5 rounded-full bg-slate-200 overflow-hidden"><div className={`h-full rounded-full bg-emerald-500 ${ready?'w-full transition-all duration-300':'animate-load-bar'}`}/></div></div></div>}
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
  const [status,setStatus]=useState('loading'),[min,setMin]=useState(false),[tab,setTab]=useState('Home'),[st,setSt]=useState(null),[prof,setProf]=useState(false),[devId,setDevId]=useState('1001');
  const login=async b=>{try{await telegramLogin(b);setStatus('ready')}catch(e){toast('error','Login failed',e.message);setStatus('fail')}};
  useEffect(()=>{tg?.ready();tg?.expand();tg?.setHeaderColor?.('#FFFFFF');tg?.setBackgroundColor?.('#F5F7F6');document.querySelector('meta[name=theme-color]')?.setAttribute('content','#F5F7F6');const t=setTimeout(()=>setMin(true),1500);
    if(tg?.initData) login({initData:tg.initData,start_param:tg.initDataUnsafe?.start_param});
    else setStatus(import.meta.env.DEV?'dev':'blocked');return()=>clearTimeout(t)},[]);
  const O=<><Toaster/><Celebrate/></>;
  if(status==='loading'||!min) return <>{O}<Splash ready={status!=='loading'}/></>;
  if(status==='blocked'||status==='fail') return <>{O}<p className="text-slate-500 p-8 text-center text-sm">Please open this app from Telegram.</p></>;
  if(status==='dev') return <>{O}<div className="max-w-md mx-auto p-6"><div className="card p-5 space-y-3"><h1>Dev Browser Login</h1>
    <input value={devId} onChange={e=>setDevId(e.target.value)} className="input num"/>
    <button onClick={()=>login({dev_id:devId})} className="btn-primary w-full">Login as Telegram ID</button></div></div></>;
  const u=tg?.initDataUnsafe?.user;
  return <div className="max-w-md mx-auto min-h-screen pb-28">{O}
    <header className="sticky top-0 z-30 flex items-center justify-between px-4 py-2.5 bg-white/[0.85] backdrop-blur-xl border-b border-slate-200/80">
      <span className="flex items-center gap-2"><Mark size={28}/><span className="text-[15px] font-bold tracking-tight">Hanura<span className="text-emerald-600">Coin</span></span></span>
      <span className="pill border border-slate-200 bg-slate-50 text-slate-600 !text-[11px] !px-2.5 !py-1"><Layers size={11}/>Stage <span className="num text-emerald-600 font-bold">{st?.stage??0}</span><span className="text-slate-400">/10</span></span>
      <button onClick={()=>setProf(true)} aria-label="Profile" className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 text-slate-500 grid place-items-center overflow-hidden active:scale-95 transition">
        {u?.photo_url?<img src={u.photo_url} className="w-full h-full object-cover"/>:<User size={15}/>}</button>
    </header>
    {tab==='Home'&&<Home onState={setSt}/>}{tab==='Tasks'&&<Tasks/>}{tab==='Boost'&&<Boost go={setTab}/>}{tab==='Refer'&&<Refer/>}{tab==='Wallet'&&<WalletTab/>}
    {prof&&<Profile onClose={()=>setProf(false)}/>}
    <nav className="fixed bottom-0 inset-x-0 max-w-md mx-auto z-30 grid grid-cols-5 px-2 pt-1 pb-[max(env(safe-area-inset-bottom),10px)] bg-white/90 backdrop-blur-xl border-t border-slate-200/80">
      {tabs.map(([n,I])=><button key={n} onClick={()=>setTab(n)} className={`relative pt-3 pb-1.5 flex flex-col items-center gap-1 text-[10px] font-semibold tracking-wide transition active:scale-[.96] ${tab===n?'text-emerald-600':'text-slate-400'}`}>
        <span className={`absolute top-0 h-[3px] rounded-b-full bg-emerald-500 transition-all duration-200 ${tab===n?'w-8 opacity-100':'w-0 opacity-0'}`}/><I size={20}/>{n}</button>)}
    </nav></div>;
}
