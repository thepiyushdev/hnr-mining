import {useEffect,useState} from 'react';
import {Home as HomeI,Gift,Gamepad2,Wallet,LayoutGrid,User,Layers,Volume2,VolumeX,ShieldCheck,ChevronLeft} from 'lucide-react';
import {tg,telegramLogin} from './lib/tg';
import {Mark,Ticker,Toaster,Celebrate,toast} from './components/ui.jsx';
import {initSound,useSound,toggleAll} from './lib/sound.js';
import {HeroBanner,VisualTile} from './components/VisualCard.jsx';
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

const NAV=[
  ['Home',HomeI],
  ['Cash Mode',Gift],
  ['Games',Gamepad2],
  ['Wallet',Wallet],
  ['More',LayoutGrid],
];
const SUB=['Tasks','Boost','Refer'];
const KNOWN=['Home','Cash Mode','Games','Wallet','More',...SUB];

function Splash({ready}){
  return (
    <div className="app-bg min-h-screen grid place-items-center p-8 overflow-hidden">
      <div className="flex flex-col items-center gap-6 w-full max-w-xs animate-fade">
        <div className="w-52 aspect-[16/10] rounded-3xl overflow-hidden border-2 border-amber-400/50 shadow-[0_20px_44px_-16px_rgba(8,51,30,.55)] bg-[#062415]">
          <img src="/ui/mining.png" alt="HanuraCoin" className="w-full h-full object-cover" />
        </div>
        <div className="text-center">
          <h1 className="text-[28px] font-black text-[#0C2418]">
            Hanura<span className="text-amber-500">Coin</span>
          </h1>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-800/70 mt-1">
            Mine · Play · Earn
          </p>
        </div>
        <div className="w-44 h-1.5 rounded-full bg-emerald-950/10 overflow-hidden">
          <div className={`h-full rounded-full bg-gradient-to-r from-[#0E4A2C] via-[#A3E635] to-[#F59E0B] ${ready?'w-full transition-all duration-300':'animate-load-bar'}`} />
        </div>
      </div>
    </div>
  );
}

function CashSplash(){
  const [pct,setPct]=useState(14);
  useEffect(()=>{
    const t1=setTimeout(()=>setPct(60),200);
    const t2=setTimeout(()=>setPct(92),650);
    const t3=setTimeout(()=>setPct(100),1000);
    return()=>{clearTimeout(t1);clearTimeout(t2);clearTimeout(t3)};
  },[]);
  return (
    <div className="min-h-screen grid place-items-center p-8 overflow-hidden text-emerald-50" style={{background:'radial-gradient(circle at 50% 28%, #0F4A2C 0%, #062113 58%, #04150C 100%)'}}>
      <div className="flex flex-col items-center gap-5 w-full max-w-xs animate-fade">
        <div className="w-56 aspect-video rounded-3xl overflow-hidden border-2 border-amber-400/55 shadow-[0_20px_50px_-14px_rgba(0,0,0,.75)] bg-[#041A0F]">
          <img src="/ui/cash.png" alt="Cash Mode" className="w-full h-full object-cover" />
        </div>
        <div className="text-center space-y-1">
          <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/45 text-[10px] font-black uppercase tracking-[0.18em] text-amber-200">
            <span className="w-1.5 h-1.5 rounded-full bg-lime-400 animate-ping"/> Instant Vault
          </span>
          <h1 className="font-display text-3xl font-black tracking-wide uppercase text-white pt-1">
            CASH<span className="text-[#B5F24A]">MODE</span>
          </h1>
          <p className="text-[11px] font-semibold text-emerald-200/75">UPI · Play Code · USDT BEP-20</p>
        </div>
        <div className="w-52 space-y-2">
          <div className="h-1.5 rounded-full bg-black/40 border border-amber-400/25 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-[#B5F24A] via-[#FBBF24] to-[#B5F24A] transition-all duration-500 ease-out" style={{width:`${pct}%`}}/>
          </div>
          <p className="text-[10px] text-center font-bold text-amber-200/80 tracking-wider uppercase flex items-center justify-center gap-1">
            <ShieldCheck size={12} className="text-[#B5F24A]"/> {pct<60?'Loading Vault…':pct<95?'Syncing Offers…':'Ready!'}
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
    const isCash=tab==='Cash Mode';
    const hdr=isCash?'#062113':'#FFFFFF';
    tg?.setHeaderColor?.(hdr);
    tg?.setBackgroundColor?.(isCash?'#04150C':'#F6F7F1');
    document.querySelector('meta[name=theme-color]')?.setAttribute('content',hdr);
  },[tab]);

  const openTab=n=>{
    if(n==='Earn'||n==='Cash Mode'){
      if(tab==='Cash Mode') return;
      tg?.HapticFeedback?.impactOccurred?.('medium');
      setCashBoot(true);setTab('Cash Mode');
      setTimeout(()=>setCashBoot(false),1250);
      return;
    }
    if(n==='Profile') return setProf(true);
    if(n==='Support') return setSupp(true);
    window.scrollTo?.(0,0);
    setTab(KNOWN.includes(n)?n:'Home');
  };

  const O=<><Toaster/><Celebrate/></>;
  const plain=c=><div className="app-fresh app-bg min-h-screen text-[#0C2418]">{O}{c}</div>;
  if(status==='loading'||!min) return <>{O}<Splash ready={status!=='loading'}/></>;
  if(status==='blocked'||status==='fail') return plain(<p className="text-[#4B6356] p-8 text-center text-sm font-semibold">Please open this app from Telegram.</p>);
  if(status==='dev') return plain(<div className="max-w-md mx-auto p-6"><div className="card p-5 space-y-3"><h1>Dev Browser Login</h1>
    <input value={devId} onChange={e=>setDevId(e.target.value)} className="input num"/>
    <button onClick={()=>login({dev_id:devId})} className="btn-primary w-full">Login as Telegram ID</button></div></div>);
  if(tab==='Cash Mode') return <div className="min-h-screen bg-[#050A07] text-emerald-50">{O}{cashBoot?<CashSplash/>:<Earn onExit={()=>setTab('Home')}/>}</div>;

  const u=tg?.initDataUnsafe?.user,muted=!(snd.music||snd.sfx),navKey=SUB.includes(tab)?'More':tab;

  return (
    <div className="app-fresh app-bg relative min-h-screen text-[#0C2418]">
      <div className="relative z-10 max-w-md mx-auto min-h-screen pb-28">
        {O}

        {/* Clean TapRupee / Play Rewards White Header + Gold Stage Pill */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-emerald-950/10">
          <div className="flex items-center justify-between px-4 py-2.5">
            <span className="flex items-center gap-2">
              <Mark size={32} />
              <span className="font-display text-[17px] font-black tracking-tight text-[#0B321E]">
                Hanura<span className="text-amber-500">Coin</span>
              </span>
            </span>

            <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-50 to-amber-100/90 border border-amber-300/70 px-3 py-1 text-[11px] font-extrabold text-amber-900 shadow-sm">
              <Layers size={12} className="text-amber-600" />
              S<span className="num">{st?.stage ?? 0}</span>
              <span className="text-amber-700/60">/10</span>
            </span>

            <span className="flex items-center gap-2">
              <button
                onClick={toggleAll}
                aria-label={muted ? 'Unmute' : 'Mute'}
                className={`w-9 h-9 rounded-full border grid place-items-center active:scale-90 transition ${
                  muted
                    ? 'bg-[#F3F5EE] border-emerald-950/10 text-[#7A9184]'
                    : 'bg-[#EFF8DE] border-lime-500/40 text-[#0A3B23]'
                }`}
              >
                {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
              <button
                onClick={() => setProf(true)}
                aria-label="Profile"
                className="w-9 h-9 rounded-full bg-[#F3F5EE] border-2 border-amber-400/60 text-[#0A3B23] grid place-items-center overflow-hidden active:scale-90 transition"
              >
                {u?.photo_url ? <img src={u.photo_url} className="w-full h-full object-cover" /> : <User size={16} />}
              </button>
            </span>
          </div>

          {/* Dark emerald ticker ribbon so live feed stays sharp */}
          <div className="bg-[#072919] text-emerald-50 border-t border-amber-400/20">
            <Ticker />
          </div>
        </header>

        {SUB.includes(tab) && (
          <div className="px-4 pt-3">
            <button
              onClick={() => setTab('More')}
              className="inline-flex items-center gap-1 rounded-full bg-white border border-emerald-950/10 pl-2 pr-3.5 py-1.5 text-[12px] font-extrabold text-[#0A3B23] shadow-sm active:scale-95 transition"
            >
              <ChevronLeft size={15} /> Back
            </button>
          </div>
        )}

        {/* Home: TapRupee / Play Rewards 3D Hero + 2x2 Visual Quick-Earn Grid + Live Mining Core */}
        {tab === 'Home' && (
          <>
            <div className="px-4 pt-4 space-y-3.5">
              <HeroBanner
                img="/ui/mining.png"
                badge="Cloud Mining"
                goldBadge
                title="Mine. Earn. Withdraw."
                sub="Stack HNR & unlock instant cash"
                cta="Cash Mode"
                onCta={() => openTab('Cash Mode')}
                secondaryCta="$2 / Friend"
                onSecondary={() => openTab('Refer')}
              />

              <div className="flex items-center justify-between px-1 pt-0.5">
                <h3 className="font-display text-[16px] font-black text-[#0C2418]">Quick Earn</h3>
                <button
                  type="button"
                  onClick={() => openTab('More')}
                  className="text-[12px] font-extrabold text-amber-600 active:opacity-70"
                >
                  See all →
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <VisualTile img="/ui/cash.png" title="Cash Mode" tag="Instant" onClick={() => openTab('Cash Mode')} />
                <VisualTile img="/ui/refer.png" title="Invite" tag="$2 HNR" gold onClick={() => openTab('Refer')} />
                <VisualTile img="/ui/chest.png" title="Daily Chest" tag="+HNR" gold onClick={() => openTab('Tasks')} />
                <VisualTile img="/ui/games.png" title="Play & Win" tag="Arcade" onClick={() => openTab('Games')} />
              </div>
            </div>
            <Home onState={setSt} go={openTab} />
          </>
        )}

        {tab === 'Games' && (
          <>
            <div className="px-4 pt-4">
              <HeroBanner
                img="/ui/games.png"
                badge="Play & Earn"
                goldBadge
                title="Play. Win. Stack."
                sub="Fast arcade rounds & daily spins"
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
              <HeroBanner
                img="/ui/creator.png"
                badge="Daily & Bounties"
                goldBadge
                title="Tap. Complete. Claim."
                sub="Daily chest + creator rewards"
              />
            </div>
            <Tasks goTab={openTab} />
          </>
        )}

        {tab === 'Boost' && (
          <>
            <div className="px-4 pt-3">
              <HeroBanner
                img="/ui/leaderboard.png"
                badge="Top Miners"
                goldBadge
                title="Boost Your Rate"
                sub="Climb faster into Top 20,000"
              />
            </div>
            <Boost go={openTab} />
          </>
        )}

        {tab === 'Refer' && (
          <>
            <div className="px-4 pt-3">
              <HeroBanner
                img="/ui/refer.png"
                badge="4X Reward Live"
                goldBadge
                title="Earn $2 Per Friend"
                sub="Unlocks at 100k HNR mined"
              />
            </div>
            <Refer />
          </>
        )}

        {prof && <Profile onClose={() => setProf(false)} />}
        {supp && <SupportModal onClose={() => setSupp(false)} />}

        {/* TapRupee / Play Rewards Crisp White Bottom Nav with Emerald + Gold Active State */}
        <nav
          aria-label="Main"
          className="fixed bottom-0 inset-x-0 max-w-md mx-auto z-30 grid grid-cols-5 px-2 pt-1.5 pb-[max(env(safe-area-inset-bottom),10px)] bg-white/95 backdrop-blur border-t border-emerald-950/10 shadow-[0_-10px_28px_-14px_rgba(8,51,30,.14)]"
        >
          {NAV.map(([n, I]) => {
            const a = navKey === n;
            const isGold = n === 'Cash Mode';
            return (
              <button
                key={n}
                onClick={() => openTab(n)}
                aria-current={a ? 'page' : undefined}
                className="relative min-h-[54px] py-1 flex flex-col items-center justify-center gap-1 text-[10.5px] font-extrabold tracking-tight transition active:scale-90"
              >
                {a && (
                  <span
                    className={`absolute top-0 w-9 h-1 rounded-full ${
                      isGold ? 'bg-amber-500' : 'bg-[#0A3B23]'
                    }`}
                  />
                )}
                <span
                  className={`w-10 h-7 rounded-xl grid place-items-center transition-all ${
                    a
                      ? isGold
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-[#E9F7CF] text-[#0A3B23]'
                      : 'text-[#7A9184]'
                  }`}
                >
                  <I size={19} strokeWidth={a ? 2.6 : 2} />
                </span>
                <span className={a ? (isGold ? 'text-amber-700' : 'text-[#0A3B23]') : 'text-[#7A9184]'}>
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
