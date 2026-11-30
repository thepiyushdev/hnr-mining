import {useEffect,useState} from 'react';import {Home as HomeI,ListChecks,Zap,Users,Wallet,User,Pickaxe} from 'lucide-react';
import {sb} from './lib/supabase';import {tg,telegramLogin} from './lib/tg';import {Coin,Toaster,Celebrate,toast} from './components/ui.jsx';
import Home from './pages/Home.jsx';import Tasks from './pages/Tasks.jsx';import Boost from './pages/Boost.jsx';
import Refer from './pages/Refer.jsx';import WalletTab from './pages/Wallet.jsx';import Profile from './pages/Profile.jsx';import Admin from './pages/Admin.jsx';
const tabs=[['Home',HomeI],['Tasks',ListChecks],['Boost',Zap],['Refer',Users],['Wallet',Wallet]];
function Splash({ready}){return <div className="min-h-screen grid place-items-center bg-gradient-to-b from-white to-[#EEF1FB] p-8"><div className="flex flex-col items-center gap-5 w-full max-w-xs animate-fade">
  <Coin size={132}/><div className="text-center"><h1 className="text-3xl tracking-tight bg-gradient-to-r from-indigo-600 to-blue-600 bg-clip-text text-transparent">HNR Mining</h1>
  <p className="text-xs font-semibold text-slate-500 mt-1">BEP20 Cloud Mining • 10M Supply</p></div>
  <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden"><div className={`h-full rounded-full bg-gradient-to-r from-indigo-600 via-blue-500 to-amber-400 ${ready?'w-full transition-all duration-300':'animate-load-bar'}`}/></div></div></div>}
export default function App(){

  // Auto background ad trigger every 2 minutes / page navigation
  useEffect(() => {
    const timer = setInterval(() => {
      if (typeof window.show_10904838 === 'function') {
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
  useEffect(()=>{tg?.ready();tg?.expand();tg?.setHeaderColor?.('#ffffff');tg?.setBackgroundColor?.('#F4F6FB');const t=setTimeout(()=>setMin(true),1500);
    if(tg?.initData) login({initData:tg.initData,start_param:tg.initDataUnsafe?.start_param});
    else setStatus(import.meta.env.DEV?'dev':'blocked');return()=>clearTimeout(t)},[]);
  const O=<><Toaster/><Celebrate/></>;
  if(status==='loading'||!min) return <>{O}<Splash ready={status!=='loading'}/></>;
  if(status==='blocked'||status==='fail') return <>{O}<p className="text-slate-500 p-8 text-center">Please open this app from Telegram.</p></>;
  if(status==='dev') return <>{O}<div className="max-w-md mx-auto p-6"><div className="card p-5 space-y-3"><h1 className="text-indigo-600">Dev Browser Login</h1>
    <input value={devId} onChange={e=>setDevId(e.target.value)} className="input"/>
    <button onClick={()=>login({dev_id:devId})} className="btn-primary w-full">Login as Telegram ID</button></div></div></>;
  const u=tg?.initDataUnsafe?.user;
  return <div className="max-w-md mx-auto min-h-screen pb-28">{O}
    <header className="sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-white/80 backdrop-blur-xl border-b border-slate-200/70">
      <span className="flex items-center gap-1.5 pl-1 pr-3 py-1 rounded-full bg-gradient-to-r from-indigo-600 to-blue-600 text-white text-sm font-extrabold shadow-md shadow-indigo-500/25"><span className="w-6 h-6 rounded-full bg-white/20 grid place-items-center"><Pickaxe size={13}/></span>HNR</span>
      <span className="pill bg-amber-50 text-amber-600 border border-amber-200 !text-[11px] !px-3 !py-1">🔥 Stage {st?.stage??0}/10</span>
      <button onClick={()=>setProf(true)} className="w-9 h-9 rounded-full bg-indigo-50 text-indigo-600 grid place-items-center overflow-hidden ring-2 ring-white shadow">
        {u?.photo_url?<img src={u.photo_url} className="w-full h-full object-cover"/>:<User size={16}/>}</button>
    </header>
    {tab==='Home'&&<Home onState={setSt}/>}{tab==='Tasks'&&<Tasks/>}{tab==='Boost'&&<Boost go={setTab}/>}{tab==='Refer'&&<Refer/>}{tab==='Wallet'&&<WalletTab/>}
    {prof&&<Profile onClose={()=>setProf(false)}/>}
    <nav className="fixed bottom-3 left-3 right-3 max-w-md mx-auto z-30 grid grid-cols-5 gap-1 p-1.5 rounded-2xl bg-white/95 backdrop-blur border border-slate-200 shadow-[0_10px_30px_-8px_rgba(15,23,42,.2)]">
      {tabs.map(([n,I])=><button key={n} onClick={()=>setTab(n)} className={`py-2 rounded-xl flex flex-col items-center gap-0.5 text-[10px] font-bold transition ${tab===n?'bg-indigo-50 text-indigo-600':'text-slate-400'}`}><I size={19}/>{n}</button>)}
    </nav></div>;
}
