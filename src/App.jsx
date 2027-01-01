import './clean-blue.css';
import TgeModal from './components/TgeModal.jsx';
import { Suspense, lazy, useEffect, useState } from 'react';
import {
  Home as HomeI, CheckSquare, Users, Gift, Gamepad2, Wallet, LayoutGrid, User, Volume2, VolumeX, ChevronLeft, ShieldCheck,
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
  ['Tasks', CheckSquare],
  ['Refer', Users],
  ['Wallet', Wallet],
];
const SUB = ['Boost'];
const KNOWN = ['Home', 'Tasks', 'Refer', 'Wallet', 'Boost'];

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
    if (n === 'Friends') n = 'Refer';
    setTab(KNOWN.includes(n) ? n : 'Home');
  };

  const O = <><Toaster /><Celebrate /></>;
  const plain = (c) => <div className="duo-app min-h-screen bg-white text-[#2B2B2B]">{O}{c}</div>;
  const [tgeOpen, setTgeOpen] = useState(false);
  useEffect(() => {
    if (status && !['loading', 'blocked', 'fail', 'dev'].includes(status) && !sessionStorage.getItem('hnr_tge_seen_v2')) {
      sessionStorage.setItem('hnr_tge_seen_v2', '1');
      setTimeout(() => setTgeOpen(true), 250);
    }
  }, [status]);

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
  const navKey = SUB.includes(tab) ? 'Home' : tab;

  return (
    <div className="duo-app relative min-h-screen bg-white text-[#2B2B2B]">
      <div className="relative z-10 max-w-md mx-auto min-h-screen pb-28">
        {O}

        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/80">
          <div className="flex items-center justify-between px-4 py-2.5">
            <span className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-[#007AFF] text-white font-black text-sm grid place-items-center shadow-sm">H</span>
              <span className="text-[17px] font-extrabold tracking-tight text-slate-900">
                Hanura<span className="text-[#007AFF]">Coin</span>
              </span>
            </span>

            <span className="flex items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-[#DBEAFE] px-2.5 py-1 text-[11px] font-bold text-[#007AFF]">
                Stage <span className="num ml-1">{st?.stage ?? 0}</span>
              </span>

              <button
                onClick={toggleAll}
                aria-label={muted ? 'Unmute' : 'Mute'}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 grid place-items-center active:scale-95 transition"
              >
                {muted ? <VolumeX size={15} strokeWidth={2.3} /> : <Volume2 size={15} strokeWidth={2.3} />}
              </button>

              <button
                onClick={() => setProf(true)}
                aria-label="Profile"
                className="w-8 h-8 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#007AFF] grid place-items-center overflow-hidden active:scale-95 transition"
              >
                {u?.photo_url ? <img src={u.photo_url} alt="" loading="lazy" className="w-full h-full object-cover" /> : <User size={15} strokeWidth={2.3} />}
              </button>
            </span>
          </div>
        </header>

        {SUB.includes(tab) && (
          <div className="px-4 pt-3">
            <button onClick={() => setTab('Home')} className="btn-soft !py-1.5 !px-3 !text-[12px]">
              <ChevronLeft size={15} strokeWidth={3} /> Back
            </button>
          </div>
        )}

        {tab === 'Home' && (
          <Home onState={setSt} go={openTab} onOpenTge={() => setTgeOpen(true)} />
        )}

        <Suspense fallback={<TabLoader />}>
          {tab === 'Wallet' && <WalletTab />}
          {tab === 'Tasks' && <Tasks goTab={openTab} />}
          {tab === 'Boost' && (
            <>
              <div className="px-4 pt-3"><DuoVisualHero img="/ui/leaderboard.webp" badge="2X Speed" title="Boost Mining" /></div>
              <Boost go={openTab} />
            </>
          )}
          {tab === 'Refer' && <Refer />}
          {prof && <Profile onClose={() => setProf(false)} />}
          {supp && <SupportModal onClose={() => setSupp(false)} />}
          <TgeModal open={tgeOpen} onClose={() => setTgeOpen(false)} />
        </Suspense>

        <nav
          aria-label="Main"
          className="fixed bottom-0 inset-x-0 max-w-md mx-auto z-30 grid grid-cols-4 gap-1 px-2 pt-2 pb-[max(env(safe-area-inset-bottom),10px)] bg-white/95 backdrop-blur border-t border-slate-200/80"
        >
          {NAV.map(([n, I]) => {
            const a = navKey === n;
            return (
              <button
                key={n}
                onClick={() => openTab(n)}
                aria-current={a ? 'page' : undefined}
                className={`min-h-[48px] py-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition active:scale-95 ${
                  a ? 'text-[#007AFF]' : 'text-slate-400'
                }`}
              >
                <I size={21} strokeWidth={a ? 2.5 : 2} />
                <span className="text-[10px] font-bold tracking-wide">{n === 'Refer' ? 'Friends' : n}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
