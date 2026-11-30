import {useEffect,useState} from 'react';import {Home as HomeI,ListChecks,Zap,Users,Wallet,User} from 'lucide-react';
import {sb} from './lib/supabase';import {tg,telegramLogin} from './lib/tg';
import Home from './pages/Home.jsx';import Tasks from './pages/Tasks.jsx';import Boost from './pages/Boost.jsx';
import Refer from './pages/Refer.jsx';import WalletTab from './pages/Wallet.jsx';import Profile from './pages/Profile.jsx';import Admin from './pages/Admin.jsx';
const tabs=[['Home',HomeI],['Tasks',ListChecks],['Boost',Zap],['Refer',Users],['Wallet',Wallet]];
export default function App(){
  if(location.pathname.startsWith('/admin')) return <Admin/>;
  const [status,setStatus]=useState('loading'),[tab,setTab]=useState('Home'),[st,setSt]=useState(null),[prof,setProf]=useState(false),[devId,setDevId]=useState('1001');
  const login=async b=>{try{await telegramLogin(b);setStatus('ready')}catch(e){alert(e.message);setStatus('fail')}};
  useEffect(()=>{tg?.ready();tg?.expand();
    if(tg?.initData) login({initData:tg.initData,start_param:tg.initDataUnsafe?.start_param});
    else setStatus(import.meta.env.DEV?'dev':'blocked')},[]);
  if(status==='loading') return <p className="text-zinc-400 p-8 text-center">Connecting…</p>;
  if(status==='blocked'||status==='fail') return <p className="text-zinc-400 p-8 text-center">Please open this app from Telegram.</p>;
  if(status==='dev') return <div className="max-w-md mx-auto p-6 text-white space-y-3"><h1 className="text-emerald-400 font-bold">Dev Browser Login</h1>
    <input value={devId} onChange={e=>setDevId(e.target.value)} className="w-full bg-black/40 p-2 rounded"/>
    <button onClick={()=>login({dev_id:devId})} className="w-full py-2 rounded bg-emerald-500 text-black font-semibold">Login as Telegram ID</button></div>;
  const u=tg?.initDataUnsafe?.user;
  return <div className="max-w-md mx-auto min-h-screen bg-obsidian text-white pb-20">
    <header className="flex items-center justify-between p-4 border-b border-white/10">
      <span className="font-bold text-emerald-400">HNR</span>
      <span className="text-xs px-2 py-1 rounded-full bg-amber-400/20 text-amber-300">Halving {st?.stage??0}/10</span>
      <button onClick={()=>setProf(true)} className="w-8 h-8 rounded-full bg-white/10 grid place-items-center overflow-hidden">
        {u?.photo_url?<img src={u.photo_url} className="w-full h-full"/>:<User size={16}/>}</button>
    </header>
    {tab==='Home'&&<Home onState={setSt}/>}{tab==='Tasks'&&<Tasks/>}{tab==='Boost'&&<Boost/>}{tab==='Refer'&&<Refer/>}{tab==='Wallet'&&<WalletTab/>}
    {prof&&<Profile onClose={()=>setProf(false)}/>}
    <nav className="fixed bottom-0 inset-x-0 max-w-md mx-auto grid grid-cols-5 bg-black/80 backdrop-blur border-t border-white/10">
      {tabs.map(([n,I])=><button key={n} onClick={()=>setTab(n)} className={`py-3 flex flex-col items-center text-[10px] ${tab===n?'text-emerald-400':'text-zinc-500'}`}><I size={18}/>{n}</button>)}
    </nav></div>;
}
