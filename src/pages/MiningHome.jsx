/* MiningHome — drop-in replacement for Home.jsx (same props: onState, go).
   Every legacy Home section is still here; new: dark Mining Core hero, Starter Quest,
   2x boost, 7-day streak strip. If /api/mining-hub is unreachable the page falls back
   to the old direct-RPC flow, so mining never stops working. */
import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  Zap, Clock, Rocket, Gauge, Pickaxe, Coins, Trophy, Timer, CircleDollarSign, ListChecks,
  Users, Wallet as WalletI, Crown, Flame, CheckCircle2, Gift,
} from 'lucide-react';
import { sb } from '../lib/supabase';
import { hubCall, haptic } from '../lib/hub';
import { useAds } from '../hooks/useAds.jsx';
import { Ico, Pill, f, Sk, toast, celebrate, useCountUp } from '../components/ui.jsx';
import { sfx } from '../lib/sound.js';
import PromoCarousel from '../components/PromoCarousel.jsx';
import { ConfettiLayer, confettiBurst } from '../components/Confetti.jsx';
import WelcomePass from '../components/WelcomePass.jsx';
import EligibilityStrip from '../components/EligibilityStrip.jsx';
import CreatorTasks from '../components/CreatorTasks.jsx';
import { LiveMined } from '../components/LiveMined.jsx';
import RoadmapCard, { CommunityMilestone } from './Roadmap.jsx';

/* ───────── constants ───────── */
const t2 = (n) => Number(n || 0).toFixed(2);
const pad = (n) => String(n).padStart(2, '0');
const hmsOf = (sec) => `${pad(Math.floor(sec / 3600))}:${pad(Math.floor((sec % 3600) / 60))}:${pad(sec % 60)}`;
const ms = (v) => (v ? new Date(v).getTime() : 0);
const overlap = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));

const MSG = {
  time_boost: ['Time boost applied', '−30 minutes off this session'],
  coin_boost: ['Coin boost active', '+25% mining rate this session'],
};
const RANKS = [['Rookie', 0], ['Miner', 1000], ['Pro', 5000], ['Elite', 25000], ['Legend', 100000]];
const QA = [['Tasks', ListChecks, 'violet'], ['Boost', Zap, 'amber'], ['Refer', Users, 'rose'], ['Wallet', WalletI, 'sky']];

// Display only — the real amounts come from your claim_daily_checkin RPC. Keep in sync with Tasks.jsx.
const STREAK_REWARDS = [50, 100, 150, 200, 300, 400, 500];
// Which ad placement useAds() should use for the 2x boost. Reuses an existing key; change if you add a new one.
const AD_BOOST = 'coin_boost';
const FIRST_SESSION_AD = false; // same flag as the old Home.jsx

const DARK = 'duo-card text-[#3C3C3C]';
const R = 86, C = 2 * Math.PI * R;

const utcLeft = () => {
  const n = new Date();
  const end = Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1);
  return hmsOf(Math.max(0, Math.floor((end - n.getTime()) / 1000)));
};

/* ───────── small live pieces (own timers, so the page doesn't re-render) ───────── */
function LiveAmount({ calc, running }) {
  const [v, setV] = useState(() => calc(Date.now()));
  useEffect(() => {
    setV(calc(Date.now()));
    if (!running) return;
    const t = setInterval(() => setV(calc(Date.now())), 150);
    return () => clearInterval(t);
  }, [calc, running]);
  return <>{v.toFixed(4)}</>;
}

function BoostLeft({ until }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const left = Math.max(0, Math.floor((ms(until) - now) / 1000));
  return <span className="num">{hmsOf(left).replace(/^00:/, '')}</span>;
}

function BalancePts({ v }) { const pts = useCountUp(v); return f(pts); }

/* ───────── Mining Core button ───────── */
function Core({ prog, running, done, hms, boosted, onClick }) {
  const on = running || done;
  const lit = Math.round(prog * 60);
  return (
    <div className="relative w-56 h-56 mx-auto">
      {!running && <span className={`absolute inset-8 rounded-full animate-ping ${done ? 'bg-lime-300/25' : 'bg-emerald-400/20'}`} />}
      <svg viewBox="0 0 220 220" className="absolute inset-0 w-full h-full pointer-events-none" fill="none">
        {Array.from({ length: 60 }, (_, i) => (
          <line key={i} x1="110" y1="4" x2="110" y2={i % 5 === 0 ? 15 : 10} transform={`rotate(${i * 6} 110 110)`}
            stroke={on && i < lit ? (done ? '#FDE047' : '#34D399') : '#143524'}
            strokeOpacity={on && i < lit ? 1 : 0.9} strokeWidth={i % 5 === 0 ? 2 : 1.2} strokeLinecap="round" />
        ))}
        <circle cx="110" cy="110" r={R} stroke="#0E2A1B" strokeWidth="6" />
        {on && (
          <circle cx="110" cy="110" r={R} stroke={done ? '#FACC15' : '#34D399'} strokeWidth="6" strokeLinecap="round"
            strokeDasharray={`${C * prog} ${C}`} transform="rotate(-90 110 110)"
            style={{ filter: 'drop-shadow(0 0 6px rgba(52,211,153,.65))', transition: 'stroke-dasharray .9s linear' }} />
        )}
      </svg>
      {boosted && (
        <span className="absolute top-2 right-2 z-10 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-lime-300 text-[#050A07] text-[10px] font-black">
          <Zap size={10} strokeWidth={3} />2x
        </span>
      )}
      <div className="absolute inset-[34px]">
        <button disabled={running} onClick={onClick}
          aria-label={running ? 'Mining in progress' : done ? 'Claim HNR' : 'Start mining'}
          className={`relative w-full h-full rounded-full flex flex-col items-center justify-center gap-1 border-2 transition duration-200 active:scale-95 disabled:active:scale-100 ${
            done ? 'bg-gradient-to-br from-lime-300 to-amber-400 text-[#050A07] border-lime-100 shadow-[0_0_44px_rgba(250,204,21,.55)] animate-pulse'
            : running ? 'bg-gradient-to-br from-emerald-900 to-[#06150D] text-emerald-50 border-emerald-500/40 shadow-[0_0_30px_rgba(16,185,129,.3)]'
            : 'bg-gradient-to-br from-emerald-400 to-emerald-700 text-white border-emerald-200/50 shadow-[0_0_44px_rgba(16,185,129,.55)]'}`}>
          <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_18%,rgba(255,255,255,.35),transparent_52%)] pointer-events-none" />
          {running ? (<>
            <span className="relative text-[11px] font-semibold text-emerald-300">Mining…</span>
            <span className="relative num text-[26px] font-bold leading-none">{hms}</span>
            <span className="relative text-[10px] text-emerald-200/60">until you can claim</span>
          </>) : done ? (<>
            <Coins size={26} className="relative" />
            <span className="relative font-display text-[17px] font-black leading-none">Claim HNR</span>
          </>) : (<>
            <Pickaxe size={28} className="relative" />
            <span className="relative font-display text-[17px] font-black leading-none">Start Mining</span>
            <span className="relative text-[10px] font-semibold text-white/80">3-hour session</span>
          </>)}
        </button>
      </div>
    </div>
  );
}

/* ───────── Hero card: balance + core + live earnings + 2x boost ───────── */
function HeroCard({ s, ses, hub, rate, open, running, done, prog, hms, onCore, onBoost, boostBusy }) {
  const st = ses ? ms(ses.started_at) : 0, en = ses ? ms(ses.ends_at) : 0;
  const b = hub?.boost;
  const mult = b?.mult || 2, bf = ms(b?.from), bu = ms(b?.until);
  const total = rate * 3;
  const span = Math.max(1, en - st);
  const calc = useMemo(() => (t) => {
    if (!open) return 0;
    const p = Math.min(1, Math.max(0, (t - st) / span));
    return total * p + total * (mult - 1) * overlap(st, Math.min(t, en), bf, bu) / span;
  }, [open, st, en, span, total, mult, bf, bu]);
  const claimEst = total * (1 + ((mult - 1) * overlap(st, en, bf, bu)) / span);
  const pts = Number(s.points);
  const ri = RANKS.reduce((a, [, t], i) => (pts >= t ? i : a), 0);
  const boosted = !!b?.active;
  const pct = Math.max(running ? 6 : 0, Math.round(prog * 100));

  return (
    <div className="space-y-4">
      {/* My-Age Blue Top Hero */}
      <div className="-mx-4 -mt-4 px-4 pt-6 pb-11 bg-gradient-to-b from-[#1EA1FF] via-[#1089FF] to-[#0074F0] text-white">
        <div className="relative mx-auto w-[212px] h-[212px] rounded-full border-[3px] border-dashed border-white/35 flex flex-col items-center justify-center text-center bg-white/[0.06]">
          <span className="text-[12px] font-medium text-white/85">Your $HNR</span>
          <p className="font-display text-[36px] leading-tight font-extrabold tracking-tight tabular-nums mt-0.5">
            <BalancePts v={s.points} />
          </p>
          <span className="mt-1 text-[11px] font-semibold text-white/80">
            {done ? 'Vault ready to claim' : running ? `Mining · ${hms}` : `Lv.${ri + 1} ${RANKS[ri][0]}`}
          </span>
        </div>

        {/* 3 Clean Stats Row */}
        <div className="mt-6 grid grid-cols-3 text-center">
          <div>
            <p className="text-[15px] font-bold num">{t2(rate)}</p>
            <p className="text-[11px] text-white/75 mt-0.5">HNR / hr</p>
          </div>
          <div>
            <p className="text-[15px] font-bold num">Lv.{ri + 1}</p>
            <p className="text-[11px] text-white/75 mt-0.5">{RANKS[ri][0]}</p>
          </div>
          <div>
            <p className="text-[15px] font-bold">Mar 23</p>
            <p className="text-[11px] text-white/75 mt-0.5">Target TGE</p>
          </div>
        </div>
      </div>

      {/* Overlapping Clean White Mining Vault Card */}
      <div className="-mt-7 relative z-10 bg-white rounded-[22px] p-4 shadow-[0_6px_24px_rgba(15,23,42,0.07)] space-y-3">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
              {done ? 'Session Complete' : running ? (boosted ? 'Mining · 2x Active' : 'Mining Vault') : '3-Hour Mining Vault'}
            </p>
            <p className="text-[24px] font-extrabold text-slate-900 leading-tight mt-0.5 tabular-nums">
              {running ? (
                <>+<LiveAmount calc={calc} running /> <span className="text-xs font-semibold text-slate-400">HNR</span></>
              ) : done ? (
                <>+{t2(claimEst)} <span className="text-xs font-semibold text-slate-400">HNR</span></>
              ) : (
                <>0 <span className="text-xs font-semibold text-slate-400">of {t2(total)} HNR</span></>
              )}
            </p>
          </div>
          <span className="text-[12px] font-bold num text-[#168AFF] bg-[#E8F3FF] px-2.5 py-1 rounded-full">
            {running ? hms : done ? '100%' : '03:00:00'}
          </span>
        </div>

        {/* Slim My-Age Vault Progress Bar */}
        <div className="h-2 rounded-full bg-[#EDF1F7] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${done ? 'bg-[#F59E0B]' : 'bg-[#168AFF]'}`}
            style={{ width: `${pct}%` }}
          />
        </div>

        <button
          type="button"
          disabled={running}
          onClick={onCore}
          className={`w-full py-3.5 rounded-[16px] text-[15px] font-bold flex items-center justify-center gap-2 transition active:scale-[0.98] ${
            done ? 'bg-[#168AFF] text-white shadow-[0_6px_16px_rgba(22,138,255,0.28)]'
            : running ? 'bg-[#E8F3FF] text-[#168AFF]'
            : 'bg-[#168AFF] text-white shadow-[0_6px_16px_rgba(22,138,255,0.28)]'
          }`}
        >
          <Pickaxe size={17} strokeWidth={2.4} />
          {done ? `Claim +${t2(claimEst)} HNR` : running ? `Mining · ${hms}` : 'Start Mining'}
        </button>

        {hub && (
          <button
            onClick={onBoost}
            disabled={boosted || boostBusy}
            className="w-full py-2.5 px-3.5 rounded-[14px] bg-[#F2F6FC] text-[#168AFF] flex items-center justify-between text-[13px] font-bold transition active:scale-[0.98] disabled:opacity-60"
          >
            <span className="flex items-center gap-2">
              <img src="/ui/icon_boost.webp" alt="" className="w-6 h-6 rounded-lg object-cover shrink-0" />
              {boosted ? <>2x Speed Active · <BoostLeft until={b.until} /></> : boostBusy ? 'Activating…' : '2x Mining Speed (2 Hours)'}
            </span>
            {!boosted && <span className="px-2.5 py-1 rounded-full bg-white text-[#168AFF] text-[11px] font-bold shadow-sm">Watch ad</span>}
          </button>
        )}
      </div>
    </div>
  );
}

function StarterQuest({ q, onStep }) {
  const done = q.steps.filter(Boolean).length;
  const items = [
    ['/ui/logo.webp', 'Start mine'],
    ['/ui/icon_boost.webp', '2x Boost'],
    ['/ui/invite_card.webp', 'Invite 1'],
  ];
  return (
    <div className="duo-card p-3.5 space-y-3 bg-white">
      <div className="flex items-center justify-between">
        <p className="text-[13.5px] font-black text-[#2B2B2B] flex items-center gap-2">
          <img src="/ui/chest_card.webp" alt="" className="w-6 h-6 rounded-lg object-cover border border-[#E5E5E5]" />
          Starter Quest <span className="num text-[#46A302]">({done}/3)</span>
        </p>
        <span className="rounded-full bg-[#FFF3D6] border border-[#FFD984] px-2 py-0.5 text-[10.5px] font-black text-[#C47100]">
          +{f(q.bonus)} HNR
        </span>
      </div>
      <div className="h-2.5 rounded-full bg-[#E5E5E5] overflow-hidden">
        <div className="h-full rounded-full bg-[#58CC02] transition-all duration-500" style={{ width: `${(done / 3) * 100}%` }} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        {items.map(([img, label], i) => {
          const ok = q.steps[i];
          const inner = (
            <>
              <div className="relative w-11 h-11">
                <img src={img} alt={label} className={`w-11 h-11 rounded-xl object-cover border-2 ${ok ? 'border-[#58CC02]' : 'border-[#E5E5E5]'}`} />
                {ok && (
                  <span className="duo-solid absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#58CC02] border-2 border-white grid place-items-center text-white">
                    <CheckCircle2 size={12} strokeWidth={3} />
                  </span>
                )}
              </div>
              <span className={`text-[11px] font-black leading-tight ${ok ? 'text-[#46A302]' : 'text-[#2B2B2B]'}`}>{label}</span>
            </>
          );
          return ok ? (
            <div key={label} className="rounded-2xl border-2 border-[#58CC02] bg-[#E6F9D5] px-2 py-2.5 flex flex-col items-center gap-1.5 text-center">
              {inner}
            </div>
          ) : (
            <button key={label} type="button" onClick={() => onStep(i)} className="rounded-2xl border-2 border-[#E5E5E5] border-b-4 bg-white px-2 py-2.5 flex flex-col items-center gap-1.5 text-center active:translate-y-[2px] transition">
              {inner}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ───────── 7-day streak strip ───────── */
function StreakStrip({ ck, cash, busy, onClaim }) {
  const [left, setLeft] = useState(utcLeft());
  useEffect(() => {
    if (!ck.claimed_today) return;
    const t = setInterval(() => setLeft(utcLeft()), 1000);
    return () => clearInterval(t);
  }, [ck.claimed_today]);
  const streak = Number(ck.streak || 0), next = Number(ck.next_day || 1);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-[18px] font-bold text-slate-900">Today</h2>
        <span className="text-[12px] font-semibold text-slate-400">Day {streak}/7</span>
      </div>

      <div className="bg-white rounded-[22px] p-4 shadow-[0_2px_12px_rgba(15,23,42,0.05)] space-y-4">
        <div className="grid grid-cols-7 gap-1.5 text-center">
          {STREAK_REWARDS.map((pts, i) => {
            const day = i + 1;
            const past = day <= streak && (ck.claimed_today || day < next);
            const current = !ck.claimed_today && day === next;
            return (
              <div key={day} className="flex flex-col items-center gap-1.5">
                <span className="text-[10px] font-medium text-slate-400">Day {day}</span>
                <div className={`w-9 h-9 rounded-full flex items-center justify-center text-[11px] font-bold transition ${
                  past ? 'bg-white border-2 border-[#168AFF] text-[#168AFF]'
                  : current ? 'bg-[#168AFF] text-white shadow-[0_4px_10px_rgba(22,138,255,0.3)]'
                  : 'bg-[#F2F4F7] text-slate-500'
                }`}>
                  {past ? <CheckCircle2 size={16} strokeWidth={2.5} /> : pts}
                </div>
              </div>
            );
          })}
        </div>

        {ck.claimed_today ? (
          <div className="w-full rounded-[14px] bg-[#F2F4F7] py-2.5 px-3.5 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 text-[#168AFF] font-semibold"><CheckCircle2 size={15} /> Checked in today</span>
            <span className="inline-flex items-center gap-1 text-slate-400 num text-[11px]"><Clock size={12} /> {left}</span>
          </div>
        ) : (
          <button
            disabled={busy}
            onClick={onClaim}
            className="w-full rounded-[16px] py-3.5 text-[14px] font-bold bg-[#168AFF] text-white shadow-[0_6px_16px_rgba(22,138,255,0.25)] transition active:scale-[0.98] disabled:opacity-60"
          >
            {busy ? 'Claiming…' : `Claim ${STREAK_REWARDS[(next - 1) % 7]} HNR points`}
          </button>
        )}
      </div>
    </div>
  );
}

/* ───────── Page ───────── */
const miningCacheKey = () => `hnr_mining_cache_v1_${window.Telegram?.WebApp?.initDataUnsafe?.user?.id || 'dev'}`;
const readMiningCache = () => {
  try {
    const j = JSON.parse(localStorage.getItem(miningCacheKey()) || 'null');
    return j && j.state ? j : null;
  } catch { return null; }
};
const writeMiningCache = (state, hub) => {
  try {
    const safeHub = hub ? {
      ...hub,
      cash_bonus: 0,
      streak_claim: null,
      starter: hub.starter ? { ...hub.starter, just_granted: false } : hub.starter,
    } : null;
    localStorage.setItem(miningCacheKey(), JSON.stringify({ state, hub: safeHub, ts: Date.now() }));
  } catch {}
};

export default function MiningHome({ onState, go , onOpenTge }) {
  const [cachedInit] = useState(() => readMiningCache());
  const [s, setS] = useState(cachedInit?.state || null);
  const [hub, setHub] = useState(cachedInit?.hub || null);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState({});
  const [loadErr, setLoadErr] = useState('');
  const [retrying, setRetrying] = useState(false);
  const lock = useRef(false);
  const { triggerRewardedAd, AdModal } = useAds();

  const apply = useCallback((j) => {
    setS(j.state); setHub(j); onState?.(j.state); writeMiningCache(j.state, j);
    if (j.starter?.just_granted) {
      celebrate({ title: 'Starter Quest complete', value: '+' + f(j.starter.bonus) + ' HNR', sub: 'One-time bonus added to your balance' });
      sfx.coin();
    }
    if (j.cash_bonus) toast('success', 'Day 7 bonus', `+${j.cash_bonus} Cash HNR added`);
  }, [onState]);

  const load = useCallback(async (isManual = false) => {
    if (isManual) setRetrying(true);
    setLoadErr('');
    try {
      const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 9000));
      const j = await Promise.race([hubCall('get_mining_state'), timeout]);
      if (j && j.state) {
        apply(j);
        setRetrying(false);
        return j;
      }
      throw new Error('empty_hub_state');
    } catch {
      try {
        const { data, error } = await sb.rpc('get_state');
        if (data) {
          setS(data);
          setHub(null);
          onState?.(data);
          writeMiningCache(data, null);
          setRetrying(false);
          return { state: data };
        }
        setLoadErr(error?.message || 'Slow connection. Tap Retry to load Mining.');
      } catch (e2) {
        setLoadErr(e2?.message || 'Network error. Tap Retry to load Mining.');
      }
      setRetrying(false);
      return { state: null };
    }
  }, [apply, onState]);

  useEffect(() => {
    if (cachedInit?.state) onState?.(cachedInit.state);
    let cancelled = false;
    load().then((res) => {
      if (!cancelled && !res?.state) {
        setTimeout(() => { if (!cancelled) load(); }, 2200);
      }
    });
    return () => { cancelled = true; };
  }, [load]);

  const ses0 = s?.session && s.session.id ? s.session : null;
  const hasOpen = !!(ses0 && !ses0.claimed);
  useEffect(() => {
    if (!hasOpen) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [hasOpen]);

  /* Mining actions: hub first, direct RPC if the hub is down (never blocks mining). */
  const mine = async (action, rpcName) => {
    if (hub) {
      try { return await hubCall(action); }
      catch (e) { if (e.status && e.status < 500) throw e; }
    }
    const { error } = await sb.rpc(rpcName);
    if (error) throw error;
    return null;
  };
  const guard = async (fn) => {
    if (lock.current) return;
    lock.current = true;
    try { await fn(); }
    catch (e) {
      /not ready/i.test(e.message) ? toast('warn', 'Not ready yet', 'Your session is still finishing…') : toast('error', 'Action failed', e.message);
      await load();
    } finally { lock.current = false; }
  };

  const doStart = () => guard(async () => {
    const j = await mine('start_mine', 'start_mining');
    j ? apply(j) : await load();
    toast('success', 'Mining started', 'Your 3-hour countdown is live', { quiet: true });
    sfx.start(); confettiBurst();
  });
  const doClaim = () => guard(async () => {
    const j = await mine('claim_mine', 'claim_mining');
    const d = j ? (apply(j), j) : await load();
    const base = Number(d?.claimed?.reward ?? d?.state?.session?.reward ?? 0), bb = Number(d?.claimed?.boost_bonus || 0);
    celebrate({ title: 'Reward claimed', value: '+' + t2(base + bb) + ' HNR', sub: bb > 0 ? `Includes +${t2(bb)} from your 2x boost` : 'Points added to your balance' });
  });
  const startCore = () => { haptic('medium'); triggerRewardedAd('start', doStart); };
  const claimCore = () => { haptic('medium'); triggerRewardedAd('claim', doClaim); };
  const startPass = () => (FIRST_SESSION_AD ? triggerRewardedAd('start', doStart) : doStart());

  const boost = () => {
    if (busy.boost) return;
    haptic('medium');
    triggerRewardedAd(AD_BOOST, async () => {
      setBusy((b) => ({ ...b, boost: true }));
      try {
        apply(await hubCall('activate_boost'));
        toast('success', '2x boost active', 'Double speed for the next 2 hours', { quiet: true });
        sfx.coin(); confettiBurst();
      } catch (e) { toast(e.status === 409 ? 'warn' : 'error', e.status === 409 ? 'Already boosted' : 'Boost failed', e.message); await load(); }
      finally { setBusy((b) => ({ ...b, boost: false })); }
    });
  };

  const claimStreak = () => {
    if (busy.streak) return;
    haptic('medium');
    triggerRewardedAd('claim', async () => { // same ad gate as the Tasks-tab check-in
      setBusy((b) => ({ ...b, streak: true }));
      try {
        const j = await hubCall('claim_streak'); apply(j);
        const r = j.streak_claim;
        if (r) toast('success', `Day ${r.streak} checked in`, `+${r.reward} HNR added`);
        sfx.coin();
      } catch (e) { toast('error', 'Check-in failed', e.message); await load(); }
      finally { setBusy((b) => ({ ...b, streak: false })); }
    });
  };

  /* legacy time/coin boosts — untouched RPC flow */
  const act = (fn) => () => triggerRewardedAd(fn, async () => {
    const { error } = await sb.rpc(fn);
    if (error) { toast('error', 'Action failed', error.message); return load(); }
    await load(); toast('success', MSG[fn][0], MSG[fn][1], { quiet: true }); sfx.coin();
  });

  const onStep = (i) => {
    haptic('light');
    if (i === 0) toast('warn', 'Tap the Mining Core', 'Your first 3-hour session starts there', { quiet: true });
    else if (i === 1) boost();
    else go?.('Refer');
  };

  if (!s) return (
    <div className="p-4 space-y-3">
      {loadErr ? (
        <div className="rounded-[20px] border-2 border-[#E5E5E5] bg-white p-5 text-center space-y-3 shadow-sm">
          <p className="text-[14px] font-black text-[#2B2B2B]">Could not load Mining</p>
          <p className="text-[12px] font-bold text-[#666666]">{loadErr}</p>
          <button
            type="button"
            disabled={retrying}
            onClick={() => load(true)}
            className="btn-primary w-full !py-3 !text-[13px]"
          >
            {retrying ? 'Retrying…' : 'Tap to Retry'}
          </button>
        </div>
      ) : (
        <>
          <div style={{ height: 176, borderRadius: 20, background: '#E5E7EB' }} className="animate-pulse" />
          <div style={{ height: 56, borderRadius: 16, background: '#E5E7EB' }} className="animate-pulse" />
          <div className="grid grid-cols-2 gap-3">
            <div style={{ height: 112, borderRadius: 20, background: '#E5E7EB' }} className="animate-pulse" />
            <div style={{ height: 112, borderRadius: 20, background: '#E5E7EB' }} className="animate-pulse" />
          </div>
        </>
      )}
    </div>
  );

  const ses = ses0;
  const st = ses ? ms(ses.started_at) : 0, en = ses ? ms(ses.ends_at) : 0;
  const open = !!ses && !ses.claimed, running = open && now < en, done = open && now >= en;
  const prog = running ? Math.min(1, Math.max(0, (now - st) / (en - st))) : done ? 1 : 0;
  const rate = s.rate * (1 + s.machine_boost / 100) * (1 + (open ? ses.boost_pct : 0) / 100);
  const hms = hmsOf(running ? Math.max(0, Math.floor((en - now) / 1000)) : 0);

  return (
    <div className="p-4 space-y-3.5">
      {AdModal}<ConfettiLayer /><WelcomePass s={s} onStart={startPass} />

      <HeroCard s={s} ses={ses} hub={hub} rate={rate} open={open} running={running} done={done} prog={prog} hms={hms}
        onCore={running ? undefined : done ? claimCore : startCore} onBoost={boost} boostBusy={!!busy.boost} />
      {hub?.checkin && <StreakStrip ck={hub.checkin} cash={hub.config?.day7_cash ?? 20} busy={!!busy.streak} onClaim={claimStreak} />}
      
      <></>

      <div className="grid grid-cols-2 gap-2.5">
        <button disabled={!running || ses.time_boosts >= 2} onClick={act('time_boost')} className="card p-3 flex items-center justify-between text-left active:scale-[0.98] transition disabled:opacity-50">
          <div>
            <p className="text-[11px] font-semibold text-slate-500">Time Boost ({open ? ses.time_boosts : 0}/2)</p>
            <p className="text-[13px] font-bold text-slate-900">−30m · Watch Ad</p>
          </div>
          <Timer size={16} className="text-[#007AFF] shrink-0" />
        </button>
        <button disabled={!running || ses.boost_pct > 0} onClick={act('coin_boost')} className="card p-3 flex items-center justify-between text-left active:scale-[0.98] transition disabled:opacity-50">
          <div>
            <p className="text-[11px] font-semibold text-slate-500">Rate Boost</p>
            <p className="text-[13px] font-bold text-slate-900">{running && ses.boost_pct > 0 ? '+25% Active' : '+25% · Watch Ad'}</p>
          </div>
          <Coins size={16} className="text-[#007AFF] shrink-0" />
        </button>
      </div>
      <button type="button" onClick={onOpenTge} className="w-full rounded-[22px] p-4 bg-gradient-to-r from-[#0074F0] to-[#27A6FF] text-white flex items-center justify-between gap-3 text-left shadow-[0_6px_18px_rgba(0,116,240,0.24)] active:scale-[0.98] transition">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-white/80">Target TGE &amp; CEX/DEX Listing</p>
          <p className="text-[19px] font-extrabold leading-tight mt-0.5">March 23, 2027</p>
        </div>
        <span className="px-3.5 py-2 rounded-full bg-white text-[#0074F0] text-[12px] font-bold shrink-0">Countdown →</span>
      </button>

          </div>
  );
}
