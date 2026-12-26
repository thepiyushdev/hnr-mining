import Ref10kEvent from './components/Ref10kEvent.jsx';
import HomeCashTasks from './components/HomeCashTasks.jsx';
import BirthdayEvent from './components/BirthdayEvent.jsx';
import { Suspense, lazy, useEffect, useState } from 'react';
import {
  Home as HomeI, Gift, Gamepad2, Wallet, LayoutGrid, User, Volume2, VolumeX, ChevronLeft, ShieldCheck,
} from 'lucide-react';
import { tg, telegramLogin } from './lib/tg';
import { Toaster, Celebrate, toast } from './components/ui.jsx';
import { initSound, useSound, toggleAll } from './lib/sound.js';
import { DuoVisualHero, DuoSquareHero, DuoImageTile, DuoMachineCard } from './components/DuoUI.jsx';
import Home from './pages/MiningHome.jsx';

/* Lazy-load all non-initial tabs so the app opens fast */
const Tasks = lazy(() => import('./pages/Tasks.jsx'));
const Earn = lazy(() => import('./pages/Earn.jsx'));
const Boost = lazy(() => import('./pages/Boost.jsx'));
const Refer = lazy(() => import('./pages/ReferralHub.jsx'));
const WalletTab = lazy(() => import('./pages/Wallet.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const Games = lazy(() => import('./pages/Games.jsx'));
const PlayCoinsCard = lazy(() => import('./pages/Games.jsx').then((m) => ({ default: m.PlayCoinsCard })));
const More = lazy(() => import('./pages/More.jsx'));
const SupportModal = lazy(() => import('./components/SupportModal.jsx'));
const Admin = lazy(() => import('./pages/Admin.jsx'));

const NAV = [
  ['Home', HomeI],
  ['Cash Mode', Gift],
  ['Games', Gamepad2],
  ['Wallet', Wallet],
  ['More', LayoutGrid],
];
const SUB = ['Tasks', 'Boost', 'Refer'];
const KNOWN = ['Home', 'Cash Mode', 'Games', 'Wallet', 'More', ...SUB];

function TabLoader() {
  return (
    <div className="p-4 space-y-3">
      <div className="h-28 rounded-2xl bg-[#F0F0F0] animate-pulse" />
      <div className="h-20 rounded-2xl bg-[#F0F0F0] animate-pulse" />
      <div className="h-20 rounded-2xl bg-[#F0F0F0] animate-pulse" />
    </div>
  );
}

function Splash() {
  return (
    <div className="min-h-screen grid place-items-center p-8 bg-white text-[#2B2B2B]">
      <div className="flex flex-col items-center gap-4 w-full max-w-xs">
        <div className="w-24 h-24 rounded-[26px] overflow-hidden border-2 border-[#E5E5E5] shadow-[0_6px_0_#E5E5E5] bg-white">
          <img src="/ui/logo.webp" alt="HanuraCoin" width="96" height="96" fetchPriority="high" className="w-full h-full object-cover" />
        </div>
        <h1 className="text-[28px] font-black tracking-tight text-[#2B2B2B]">
          Hanura<span className="text-[#58CC02]">Coin</span>
        </h1>
        <div className="w-40 h-2.5 rounded-full bg-[#E5E5E5] overflow-hidden">
          <div className="h-full rounded-full bg-[#58CC02] animate-load-bar" />
        </div>
      </div>
    </div>
  );
}

function CashSplash() {
  const [pct, setPct] = useState(20);
  useEffect(() => {
    const t1 = setTimeout(() => setPct(68), 160);
    const t2 = setTimeout(() => setPct(100), 620);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);
  return (
    <div className="min-h-screen grid place-items-center p-8 bg-white text-[#2B2B2B]">
      <div className="flex flex-col items-center gap-4 w-full max-w-xs animate-fade">
        <div className="w-28 h-28 rounded-[26px] overflow-hidden border-2 border-[#E5E5E5] shadow-[0_6px_0_#E5E5E5] bg-white">
          <img src="/ui/cash_card.webp" alt="Cash Mode" width="112" height="112" fetchPriority="high" className="w-full h-full object-cover" />
        </div>
        <div className="text-center">
          <h1 className="text-[28px] font-black tracking-tight text-[#2B2B2B]">
            Cash <span className="text-[#FF9600]">Mode</span>
          </h1>
          <p className="text-[11px] font-extrabold text-[#555555] uppercase tracking-wider mt-1">
            UPI · Play Code · BEP-20
          </p>
        </div>
        <div className="w-44 space-y-2">
          <div className="h-2.5 rounded-full bg-[#E5E5E5] overflow-hidden">
            <div className="h-full rounded-full bg-[#58CC02] transition-all duration-300 ease-out" style={{ width: `${pct}%` }} />
          </div>
          <p className="text-[11px] text-center font-extrabold text-[#555555] uppercase tracking-wider flex items-center justify-center gap-1">
            <ShieldCheck size={14} className="text-[#58CC02]" /> {pct < 90 ? 'Opening Vault…' : 'Ready!'}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  if (location.pathname.startsWith('/admin')) {
    return (
      <Suspense fallback={<Splash />}>
        <div className="theme-light min-h-screen"><Admin /></div>
      </Suspense>
    );
  }

  const [status, setStatus] = useState('loading');
  const [tab, setTab] = useState('Home');
  const [cashBoot, setCashBoot] = useState(false);
  useEffect(() => {
    if (!cashBoot) return;
    const t = setTimeout(() => setCashBoot(false), 900);
    return () => clearTimeout(t);
  }, [cashBoot]);
  const [st, setSt] = useState(null);
  const [prof, setProf] = useState(false);
  const [supp, setSupp] = useState(false);
  const [devId, setDevId] = useState('1001');
  const snd = useSound();

  const login = async (b) => {
    try { await telegramLogin(b); setStatus('ready'); }
    catch (e) { toast('error', 'Login failed', e.message); setStatus('fail'); }
  };

  useEffect(() => {
    tg?.ready();
    tg?.expand();
    initSound();
    fetch('/api/mining-hub', { method: 'OPTIONS' }).catch(() => {});
    ['/ui/mining_hero.webp', '/ui/cash_card.webp', '/ui/invite_card.webp', '/ui/chest_card.webp', '/ui/games_card.webp', '/ui/mining_core.webp'].forEach((src) => { const im = new Image(); im.decoding = 'async'; im.src = src; });
    if (tg?.initData) login({ initData: tg.initData, start_param: tg.initDataUnsafe?.start_param });
    else setStatus(import.meta.env.DEV ? 'dev' : 'blocked');
  }, []);

  useEffect(() => {
    tg?.setHeaderColor?.('#FFFFFF');
    tg?.setBackgroundColor?.('#FFFFFF');
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', '#FFFFFF');
  }, [tab]);

  const openTab = (n) => {
    if (n === 'Earn' || n === 'Cash Mode') {
      if (tab === 'Cash Mode') return;
      tg?.HapticFeedback?.impactOccurred?.('medium');
      window.scrollTo?.(0, 0);
      import('./pages/Earn.jsx');
      setCashBoot(true);
      setTab('Cash Mode');
      return;
    }
    if (n === 'Profile') return setProf(true);
    if (n === 'Support') return setSupp(true);
    window.scrollTo?.(0, 0);
    setTab(KNOWN.includes(n) ? n : 'Home');
  };

  const O = <><Toaster /><Celebrate /></>;
  const plain = (c) => <div className="duo-app min-h-screen bg-white text-[#2B2B2B]">{O}{c}</div>;
  if (status === 'loading') return <>{O}<Splash /></>;
  if (status === 'blocked' || status === 'fail') return plain(<p className="text-[#555555] p-8 text-center text-sm font-extrabold">Please open this app from Telegram.</p>);
  if (status === 'dev') return plain(<div className="max-w-md mx-auto p-6"><div className="duo-card p-5 space-y-3"><h1>Dev Browser Login</h1>
    <input value={devId} onChange={(e) => setDevId(e.target.value)} className="input num" />
    <button onClick={() => login({ dev_id: devId })} className="btn-primary w-full">Login as Telegram ID</button></div></div>);
  if (tab === 'Cash Mode') {
    return (
      <div className="duo-app min-h-screen bg-white text-[#2B2B2B]">
        {O}
        {cashBoot ? (
          <CashSplash />
        ) : (
          <Suspense fallback={<CashSplash />}>
            <Earn onExit={() => { setCashBoot(false); setTab('Home'); }} />
          </Suspense>
        )}
      </div>
    );
  }

  const u = tg?.initDataUnsafe?.user;
  const muted = !(snd.music || snd.sfx);
  const navKey = SUB.includes(tab) ? 'More' : tab;

  return (
    <div className="duo-app relative min-h-screen bg-white text-[#2B2B2B]">
      <div className="relative z-10 max-w-md mx-auto min-h-screen pb-28">
        {O}

        <header className="sticky top-0 z-30 bg-white border-b-2 border-[#E5E5E5]">
          <div className="flex items-center justify-between px-4 py-2.5">
            <span className="flex items-center gap-2.5">
              <img
                src="/ui/logo.webp"
                alt="HanuraCoin"
                width="36"
                height="36"
                fetchPriority="high"
                className="w-9 h-9 rounded-xl object-cover border-2 border-[#E5E5E5] bg-white"
              />
              <span className="text-[19px] font-black tracking-tight text-[#2B2B2B]">
                Hanura<span className="text-[#58CC02]">Coin</span>
              </span>
            </span>

            <span className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-xl bg-[#FFF3D6] border-2 border-[#FFD984] px-2 py-0.5 text-[12px] font-black text-[#C47100]">
                <img src="/ui/icon_streak.webp" alt="" width="20" height="20" className="w-5 h-5 rounded-md object-cover" />
                S<span className="num">{st?.stage ?? 0}</span>
              </span>

              <button
                onClick={toggleAll}
                aria-label={muted ? 'Unmute' : 'Mute'}
                className={`w-9 h-9 rounded-xl border-2 grid place-items-center active:translate-y-[2px] transition ${
                  muted ? 'bg-[#F7F7F7] border-[#E5E5E5] text-[#8E8E8E]' : 'bg-[#E6F9D5] border-[#BCEE8E] text-[#46A302]'
                }`}
              >
                {muted ? <VolumeX size={16} strokeWidth={2.6} /> : <Volume2 size={16} strokeWidth={2.6} />}
              </button>

              <button
                onClick={() => setProf(true)}
                aria-label="Profile"
                className="w-9 h-9 rounded-full bg-[#E6F9D5] border-2 border-[#58CC02] text-[#46A302] grid place-items-center overflow-hidden active:scale-95 transition"
              >
                {u?.photo_url ? <img src={u.photo_url} alt="" loading="lazy" className="w-full h-full object-cover" /> : <User size={16} strokeWidth={2.6} />}
              </button>
            </span>
          </div>
        </header>

        {SUB.includes(tab) && (
          <div className="px-4 pt-3">
            <button onClick={() => setTab('More')} className="btn-soft !py-1.5 !px-3 !text-[12px]">
              <ChevronLeft size={15} strokeWidth={3} /> Back
            </button>
          </div>
        )}

        {tab === 'Home' && (
          <>
            <div className="px-4 pt-4 space-y-3.5">
              <DuoVisualHero
                img="/ui/mining_hero.webp"
                badge="Cloud Mining"
                title="Mine. Play. Earn."
                cta="Cash Mode"
                onCta={() => openTab('Cash Mode')}
                secondaryCta="$2 / Friend"
                onSecondary={() => openTab('Refer')}
              />

              <div className="grid grid-cols-2 gap-3">
                <DuoImageTile img="/ui/cash_card.webp" title="Cash Mode" tag="Instant" accent="orange" onClick={() => openTab('Cash Mode')} />
                <DuoImageTile img="/ui/invite_card.webp" title="Invite" tag="$2 HNR" onClick={() => openTab('Refer')} />
                <DuoImageTile img="/ui/chest_card.webp" title="Quests" tag="+HNR" onClick={() => openTab('Tasks')} />
                <DuoImageTile img="/ui/games_card.webp" title="Games" tag="Play" accent="orange" onClick={() => openTab('Games')} />
              </div>

              <DuoMachineCard />
            </div>
            <Ref10kEvent showBanner={tab === 'Home'} onGoFriends={() => openTab('Friends')} />
            <BirthdayEvent showBanner={tab === 'Home'} onGoCash={() => openTab('Cash Mode')} onGoFriends={() => openTab('Friends')} />
            <Home onState={setSt} go={openTab} />
            <HomeCashTasks onGoCash={() => openTab('Cash Mode')} />
          </>
        )}

        <Suspense fallback={<TabLoader />}>
          {tab === 'Games' && (
            <>
              <div className="px-4 pt-4">
                <DuoSquareHero img="/ui/games_card.webp" tag="Arcade" title="Play & Win" />
              </div>
              <Games />
            </>
          )}
          {tab === 'Wallet' && (<><PlayCoinsCard go={openTab} /><WalletTab /></>)}
          {tab === 'More' && <More go={openTab} />}
          {tab === 'Tasks' && (
            <>
              <div className="px-4 pt-3"><DuoSquareHero img="/ui/chest_card.webp" tag="Daily" title="Quests & Chest" /></div>
              <Tasks goTab={openTab} />
            </>
          )}
          {tab === 'Boost' && (
            <>
              <div className="px-4 pt-3"><DuoVisualHero img="/ui/leaderboard.webp" badge="2X Speed" title="Boost Mining" /></div>
              <Boost go={openTab} />
            </>
          )}
          {tab === 'Refer' && (
            <>
              <div className="px-4 pt-3"><DuoSquareHero img="/ui/invite_card.webp" tag="4X Live" title="Earn $2 / Friend" /></div>
              <Refer />
            </>
          )}
          {prof && <Profile onClose={() => setProf(false)} />}
          {supp && <SupportModal onClose={() => setSupp(false)} />}
        </Suspense>

        <nav
          aria-label="Main"
          className="fixed bottom-0 inset-x-0 max-w-md mx-auto z-30 grid grid-cols-5 gap-1 px-2 pt-2 pb-[max(env(safe-area-inset-bottom),10px)] bg-white border-t-2 border-[#E5E5E5]"
        >
          {NAV.map(([n, I]) => {
            const a = navKey === n;
            return (
              <button
                key={n}
                onClick={() => openTab(n)}
                aria-current={a ? 'page' : undefined}
                className={`min-h-[52px] py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition active:scale-95 border-2 ${
                  a ? 'bg-[#E6F9D5] border-[#58CC02] text-[#46A302]' : 'bg-transparent border-transparent text-[#8E8E8E]'
                }`}
              >
                <I size={21} strokeWidth={a ? 2.8 : 2.3} />
                <span className="text-[10px] font-black uppercase tracking-wide">{n === 'Cash Mode' ? 'Cash' : n}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
