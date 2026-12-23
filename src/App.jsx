import {useEffect,useState} from 'react';
import {
  Home as HomeI,Gift,Gamepad2,Wallet,LayoutGrid,User,Flame,Volume2,VolumeX,
  ShieldCheck,ChevronLeft,Pickaxe,Users,ListChecks,Zap,Trophy
} from 'lucide-react';
import {tg,telegramLogin} from './lib/tg';
import {Mark,Ticker,Toaster,Celebrate,toast} from './components/ui.jsx';
import {initSound,useSound,toggleAll} from './lib/sound.js';
import {DuoBanner,DuoTile} from './components/DuoUI.jsx';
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

/* Authentic Duolingo colorful bottom nav icons */
const NAV=[
  ['Home',HomeI,'#58CC02'],
  ['Cash Mode',Gift,'#FF9600'],
  ['Games',Gamepad2,'#CE82FF'],
  ['Wallet',Wallet,'#1CB0F6'],
  ['More',LayoutGrid,'#FF4B4B'],
];
const SUB=['Tasks','Boost','Refer'];
const KNOWN=['Home','Cash Mode','Games','Wallet','More',...SUB];

function Splash({ready}){
  return (
    <div className="min-h-screen grid place-items-center p-8 overflow-hidden bg-[#58CC02] text-white">
      <div className="flex flex-col items-center gap-6 w-full max-w-xs animate-fade">
        <div
          className="w-24 h-24 rounded-[28px] bg-white grid place-items-center"
          style={{boxShadow:'0 8px 0 #46A302'}}
        >
          <Pickaxe size={48} strokeWidth={2.6} className="text-[#58CC02]" />
        </div>
        <div className="text-center">
          <h1 className="text-[32px] font-black tracking-tight text-white">
            HanuraCoin
          </h1>
          <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-white/90 mt-1">
            Mine · Play · Earn
          </p>
        </div>
        <div className="w-48 h-3.5 rounded-full bg-[#46A302] p-0.5 overflow-hidden">
          <div className={`h-full rounded-full bg-white ${ready?'w-full transition-all duration-300':'animate-load-bar'}`} />
        </div>
      </div>
    </div>
  );
}

function CashSplash(){
  const [pct,setPct]=useState(16);
  useEffect(()=>{
    const t1=setTimeout(()=>setPct(62),200);
    const t2=setTimeout(()=>setPct(92),620);
    const t3=setTimeout(()=>setPct(100),950);
    return()=>{clearTimeout(t1);clearTimeout(t2);clearTimeout(t3)};
  },[]);
  return (
    <div className="min-h-screen grid place-items-center p-8 overflow-hidden bg-[#FF9600] text-white">
      <div className="flex flex-col items-center gap-5 w-full max-w-xs animate-fade">
        <div
          className="w-24 h-24 rounded-[28px] bg-white grid place-items-center"
          style={{boxShadow:'0 8px 0 #CC7600'}}
        >
          <Gift size={46} strokeWidth={2.6} className="text-[#FF9600]" />
        </div>
        <div className="text-center space-y-1">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-[11px] font-black uppercase tracking-widest text-white">
            Instant Vault
          </span>
          <h1 className="text-[32px] font-black tracking-tight text-white pt-1">
            CASH MODE
          </h1>
          <p className="text-[12px] font-extrabold text-white/90">UPI · Play Code · USDT BEP-20</p>
        </div>
        <div className="w-52 space-y-2">
          <div className="h-3.5 rounded-full bg-[#CC7600] p-0.5 overflow-hidden">
            <div className="h-full rounded-full bg-white transition-all duration-500 ease-out" style={{width:`${pct}%`}}/>
          </div>
          <p className="text-[11px] text-center font-extrabold text-white/90 tracking-wider uppercase flex items-center justify-center gap-1">
            <ShieldCheck size={14}/> {pct<60?'Opening Vault…':pct<95?'Loading Offers…':'Ready!'}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function App(){
  if(location.pathname.startsWith('/admin')) return <div className="theme-light min-h-screen"><Admin/></div>;
  const [status,setStatus]=useState('loading'),[min,setMin]=useState(false),[tab,setTab]=useState('Home'),[cashBoot,setCashBoot]=useState(false),[st,setSt]=useState(null),[prof,setProf]=useState(false),[supp,setSupp]=useState(false),[devId,setDevId]=useState('1001');
  const snd=useSound();
  const login=async b=>{try{await telegramLogin(b);setStatus('ready')}catch(e){toast('error','Login failed',e.message);setStatus('fail')}};
  useEffect(()=>{tg?.ready();tg?.expand();initSound();const t=setTimeout(()=>setMin(true),450);
    if(tg?.initData) login({initData:tg.initData,start_param:tg.initDataUnsafe?.start_param});
    else setStatus(import.meta.env.DEV?'dev':'blocked');return()=>clearTimeout(t)},[]);
  useEffect(()=>{
    tg?.setHeaderColor?.('#FFFFFF');
    tg?.setBackgroundColor?.('#FFFFFF');
    document.querySelector('meta[name=theme-color]')?.setAttribute('content','#FFFFFF');
  },[tab]);

  const openTab=n=>{
    if(n==='Earn'||n==='Cash Mode'){
      if(tab==='Cash Mode') return;
      tg?.HapticFeedback?.impactOccurred?.('medium');
      setCashBoot(true);setTab('Cash Mode');
      setTimeout(()=>setCashBoot(false),1150);
      return;
    }
    if(n==='Profile') return setProf(true);
    if(n==='Support') return setSupp(true);
    window.scrollTo?.(0,0);
    setTab(KNOWN.includes(n)?n:'Home');
  };

  const O=<><Toaster/><Celebrate/></>;
  const plain=c=><div className="duo-app min-h-screen bg-white text-[#3C3C3C]">{O}{c}</div>;
  if(status==='loading'||!min) return <>{O}<Splash ready={status!=='loading'}/></>;
  if(status==='blocked'||status==='fail') return plain(<p className="text-[#777777] p-8 text-center text-sm font-extrabold">Please open this app from Telegram.</p>);
  if(status==='dev') return plain(<div className="max-w-md mx-auto p-6"><div className="duo-card p-5 space-y-3"><h1>Dev Browser Login</h1>
    <input value={devId} onChange={e=>setDevId(e.target.value)} className="input num"/>
    <button onClick={()=>login({dev_id:devId})} className="btn-primary w-full">Login as Telegram ID</button></div></div>);
  if(tab==='Cash Mode') return <div className="duo-app min-h-screen bg-white text-[#3C3C3C]">{O}{cashBoot?<CashSplash/>:<Earn onExit={()=>setTab('Home')}/>}</div>;

  const u=tg?.initDataUnsafe?.user,muted=!(snd.music||snd.sfx),navKey=SUB.includes(tab)?'More':tab;

  return (
    <div className="duo-app relative min-h-screen bg-white text-[#3C3C3C]">
      <div className="relative z-10 max-w-md mx-auto min-h-screen pb-28">
        {O}

        {/* Authentic Duolingo Top Stat Bar */}
        <header className="sticky top-0 z-30 bg-white border-b-2 border-[#E5E5E5]">
          <div className="flex items-center justify-between px-4 py-2.5">
            <span className="flex items-center gap-2">
              <Mark size={32} />
              <span className="text-[19px] font-black tracking-tight text-[#58CC02]">
                Hanura<span className="text-[#1CB0F6]">Coin</span>
              </span>
            </span>

            <span className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-xl bg-[#FFF4CC] border-2 border-[#FFE066] px-2.5 py-1 text-[12px] font-black text-[#FF9600]">
                <Flame size={14} strokeWidth={2.8} className="fill-[#FF9600] text-[#FF9600]" />
                S<span className="num">{st?.stage ?? 0}</span>
              </span>

              <button
                onClick={toggleAll}
                aria-label={muted ? 'Unmute' : 'Mute'}
                className={`w-9 h-9 rounded-xl border-2 grid place-items-center active:translate-y-[2px] transition ${
                  muted
                    ? 'bg-[#F7F7F7] border-[#E5E5E5] text-[#AFAFAF]'
                    : 'bg-[#DDF4FF] border-[#84D8FF] text-[#1CB0F6]'
                }`}
              >
                {muted ? <VolumeX size={16} strokeWidth={2.6} /> : <Volume2 size={16} strokeWidth={2.6} />}
              </button>

              <button
                onClick={() => setProf(true)}
                aria-label="Profile"
                className="w-9 h-9 rounded-full bg-[#DDF4FF] border-2 border-[#1CB0F6] text-[#1CB0F6] grid place-items-center overflow-hidden active:scale-95 transition"
              >
                {u?.photo_url ? <img src={u.photo_url} className="w-full h-full object-cover" /> : <User size={16} strokeWidth={2.6} />}
              </button>
            </span>
          </div>

          <div className="bg-[#F7F7F7] border-t-2 border-[#E5E5E5] text-[#4B4B4B]">
            <Ticker />
          </div>
        </header>

        {SUB.includes(tab) && (
          <div className="px-4 pt-3">
            <button
              onClick={() => setTab('More')}
              className="btn-soft !py-1.5 !px-3 !text-[12px]"
            >
              <ChevronLeft size={15} strokeWidth={3} /> Back
            </button>
          </div>
        )}

        {/* Home: Duolingo Unit Banner + Playful Quick Path + Live Mining */}
        {tab === 'Home' && (
          <>
            <div className="px-4 pt-4 space-y-3.5">
              <DuoBanner
                color="green"
                unit="UNIT 1 · CLOUD MINING"
                title="Mine. Play. Earn."
                sub="Stack HNR & unlock instant cash rewards"
                icon={Pickaxe}
                cta="Cash Mode"
                onCta={() => openTab('Cash Mode')}
                secondaryCta="$2 / Friend"
                onSecondary={() => openTab('Refer')}
              />

              <div className="grid grid-cols-2 gap-3">
                <DuoTile icon={Gift} title="Cash Mode" tag="Instant" color="orange" onClick={() => openTab('Cash Mode')} />
                <DuoTile icon={Users} title="Invite" tag="$2 HNR" color="blue" onClick={() => openTab('Refer')} />
                <DuoTile icon={ListChecks} title="Daily Quests" tag="+HNR" color="green" onClick={() => openTab('Tasks')} />
                <DuoTile icon={Gamepad2} title="Play & Win" tag="Arcade" color="purple" onClick={() => openTab('Games')} />
              </div>
            </div>
            <Home onState={setSt} go={openTab} />
          </>
        )}

        {tab === 'Games' && (
          <>
            <div className="px-4 pt-4">
              <DuoBanner
                color="purple"
                unit="ARCADE LEAGUE"
                title="Play & Win"
                sub="Quick mini-games & bonus spins"
                icon={Gamepad2}
              />
            </div>
            <Games />
          </>
        )}

        {tab === 'Wallet' && (
          <>
            <PlayCoinsCard go={openTab} />
            <WalletTab />
          </>
        )}

        {tab === 'More' && <More go={openTab} />}

        {tab === 'Tasks' && (
          <>
            <div className="px-4 pt-3">
              <DuoBanner
                color="green"
                unit="DAILY QUESTS"
                title="Complete & Claim"
                sub="Daily chest, streaks & creator bounties"
                icon={ListChecks}
              />
            </div>
            <Tasks goTab={openTab} />
          </>
        )}

        {tab === 'Boost' && (
          <>
            <div className="px-4 pt-3">
              <DuoBanner
                color="orange"
                unit="POWER UPS"
                title="Boost Your Speed"
                sub="Climb faster into the Top 20,000"
                icon={Trophy}
              />
            </div>
            <Boost go={openTab} />
          </>
        )}

        {tab === 'Refer' && (
          <>
            <div className="px-4 pt-3">
              <DuoBanner
                color="blue"
                unit="4X FRIEND BONUS"
                title="Earn $2 Per Friend"
                sub="Unlocks automatically at 100k HNR"
                icon={Users}
              />
            </div>
            <Refer />
          </>
        )}

        {prof && <Profile onClose={() => setProf(false)} />}
        {supp && <SupportModal onClose={() => setSupp(false)} />}

        {/* Authentic Duolingo Bottom Navigation Bar */}
        <nav
          aria-label="Main"
          className="fixed bottom-0 inset-x-0 max-w-md mx-auto z-30 grid grid-cols-5 gap-1 px-2 pt-2 pb-[max(env(safe-area-inset-bottom),10px)] bg-white border-t-2 border-[#E5E5E5]"
        >
          {NAV.map(([n, I, col]) => {
            const a = navKey === n;
            return (
              <button
                key={n}
                onClick={() => openTab(n)}
                aria-current={a ? 'page' : undefined}
                className={`min-h-[52px] py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition active:scale-95 border-2 ${
                  a
                    ? 'bg-[#DDF4FF] border-[#84D8FF]'
                    : 'bg-transparent border-transparent'
                }`}
              >
                <I size={22} strokeWidth={2.5} style={{ color: a ? col : '#AFAFAF' }} />
                <span
                  className="text-[10px] font-black uppercase tracking-wide"
                  style={{ color: a ? '#1899D6' : '#AFAFAF' }}
                >
                  {n === 'Cash Mode' ? 'Cash' : n}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
