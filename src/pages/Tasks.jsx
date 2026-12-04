import { createPortal } from 'react-dom';
import AdChest from '../components/AdChest.jsx';
import LuckySpin from '../components/LuckySpin.jsx';
import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Trophy, CalendarCheck, Globe, Play, CheckCircle2, Clock,
  ExternalLink, X, Flame, Crown, Sparkles, ShieldCheck, Zap, Check, Send, Twitter, Youtube, Instagram
} from 'lucide-react';
import { sb } from '../lib/supabase';
import { openLink } from '../lib/tg';
import { useAds } from '../hooks/useAds.jsx';
import { Sk, Sec, Pill, Dot, f, toast } from '../components/ui.jsx';

const TONE={'Daily Rewards':'emerald','Watch Ad Bonus':'amber','Partner & Social Quests':'sky'};
const GRAD={emerald:'bg-g-emerald shadow-glow-emerald',amber:'bg-g-amber shadow-glow-amber',sky:'bg-g-sky shadow-glow-sky'};
const STREAK_REWARDS = [50, 100, 150, 200, 300, 400, 500];
const ADSGRAM_ENABLED = false;
const MYLEAD_OFFERWALL_URL = 'https://reward-me.eu/691df650-efa9-11f1-9313-129a1c289511';
const ADSGRAM_BLOCKS = ['task-62926', 'task-62927', 'task-62928', 'task-62929'];

function getUtcCountdown() {
  const now = new Date();
  const nextUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0);
  const diff = Math.max(0, Math.floor((nextUtc - now.getTime()) / 1000));
  const p = (n) => String(n).padStart(2, '0');
  return `${p(Math.floor(diff / 3600))}:${p(Math.floor((diff % 3600) / 60))}:${p(diff % 60)}`;
}
const platIcon = (url, fallback) => {
  const u = (url || '').toLowerCase();
  if (u.includes('t.me')) return Send;
  if (/x\.com|twitter/.test(u)) return Twitter;
  if (u.includes('youtu')) return Youtube;
  if (u.includes('instagram')) return Instagram;
  return fallback;
};

function AdsgramTaskRow({ blockId, onRewarded, onEmpty }) {
  const ref = useRef(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const handleReward = async () => {
      const { data, error } = await sb.rpc('claim_adsgram_task');
      if (error) {
        toast('warn', 'Sponsored Task', error.message);
      } else {
        toast('success', 'Partner Reward Claimed!', `+${data?.reward || 200} HNR added`);
        onRewarded?.();
        setTimeout(() => setReloadKey((k) => k + 1), 1200);
      }
    };

    const handleEmpty = () => {
      setHidden(true);
      onEmpty?.(blockId);
    };

    el.addEventListener('reward', handleReward);
    el.addEventListener('onBannerNotFound', handleEmpty);
    el.addEventListener('onError', handleEmpty);
    return () => {
      el.removeEventListener('reward', handleReward);
      el.removeEventListener('onBannerNotFound', handleEmpty);
      el.removeEventListener('onError', handleEmpty);
    };
  }, [blockId, reloadKey, onRewarded, onEmpty]);

  if (hidden) return null;

  return (
    <div className="card p-3.5 relative overflow-hidden">
      <div className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-emerald-500" />
      <div className="pl-1.5">
        <adsgram-task
          key={reloadKey}
          ref={ref}
          data-block-id={blockId}
          data-debug="false"
        >
          <span
            slot="reward"
            className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[11px] font-bold num text-emerald-700"
          >
            +200 HNR
          </span>
          <div
            slot="button"
            className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 transition text-white text-xs font-semibold text-center cursor-pointer shadow-glow-emerald"
          >
            Start
          </div>
          <div
            slot="claim"
            className="py-2 px-3 rounded-xl bg-g-violet text-white text-xs font-semibold text-center cursor-pointer active:scale-95 transition"
          >
            Claim
          </div>
          <div
            slot="done"
            className="py-1.5 px-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold text-center"
          >
            Done
          </div>
        </adsgram-task>
      </div>
    </div>
  );
}

export default function Tasks() {
  const [tasks, setTasks] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [done, setDone] = useState({});
  const [timers, setTimers] = useState({});
  const [ready, setReady] = useState({});
  const [checkin, setCheckin] = useState({ streak: 0, claimed_today: false, next_day: 1 });
  const [claimingStreak, setClaimingStreak] = useState(false);
  const [utcLeft, setUtcLeft] = useState(getUtcCountdown());
  const [leaders, setLeaders] = useState([]);
  const [emptyBlocks, setEmptyBlocks] = useState({});
  const [showWall, setShowWall] = useState(false);
  useEffect(() => {
    if (!showWall) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [showWall]);
  const { triggerRewardedAd, AdModal } = useAds();

  const openOfferwall = () => {
    const tgId = window.Telegram?.WebApp?.initDataUnsafe?.user?.id;
    if (!tgId) return toast('warn', 'Telegram Required', 'Open HanuraCoin inside Telegram to earn Offerwall rewards.');
    openLink(`${MYLEAD_OFFERWALL_URL}?player_id=${tgId}`);
  };

  const load = useCallback(async () => {
    const [{ data: t }, { data: ut }, { data: ck }, { data: lb }] = await Promise.all([
      sb.from('tasks').select('*').eq('active', true).order('id'),
      sb.from('user_tasks').select('task_id,claimed_at'),
      sb.rpc('get_checkin_status'),
      sb.rpc('get_leaderboard'),
    ]);
    const m = {};
    (ut || []).forEach((x) => {
      const c = new Date(x.claimed_at).getTime();
      m[x.task_id] = Math.max(m[x.task_id] || 0, c);
    });
    setTasks(t || []);
    setDone(m);
    if (ck) setCheckin(ck);
    if (Array.isArray(lb)) setLeaders(lb);
    setLoaded(true);
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => setUtcLeft(getUtcCountdown()), 1000);
    return () => clearInterval(t);
  }, [load]);

  const handleBlockEmpty = useCallback((id) => {
    setEmptyBlocks((prev) => ({ ...prev, [id]: true }));
  }, []);

  const lock = (t) => {
    const last = done[t.id];
    if (!last) return false;
    if (t.type === 'one-time') return true;
    if (t.type === 'daily') return Date.now() - last < 86400000;
    if (t.type === 'ad') return Date.now() - last < 3600000;
    return false;
  };

  const claimStreak = () => {
    if (claimingStreak || checkin.claimed_today) return;
    triggerRewardedAd('claim', async () => {
      setClaimingStreak(true);
      const { data, error } = await sb.rpc('claim_daily_checkin');
      setClaimingStreak(false);
      if (error) return toast('error', 'Check-in failed', error.message);
      toast('success', `Day ${data.streak} Checked In!`, `+${data.reward} HNR added`);
      load();
    });
  };

  const claim = (t) =>
    triggerRewardedAd('task', async () => {
      const { error } = await sb.rpc('claim_task', { tid: t.id });
      if (error) toast('error', 'Could not claim', error.message);
      else toast('success', 'Task Complete!', `+${t.reward} HNR added`);
      load();
    });

  const go = (t) => {
    openLink(t.url);
    setTimers((prev) => ({ ...prev, [t.id]: 15 }));
    toast('warn', 'Verifying visit…', 'Claim unlocks in 15 seconds');
    const iv = setInterval(() => {
      setTimers((prev) => {
        const next = (prev[t.id] || 1) - 1;
        if (next <= 0) {
          clearInterval(iv);
          setReady((r) => ({ ...r, [t.id]: 'ok' }));
          toast('success', 'Ready to claim', t.title);
          const copy = { ...prev };
          delete copy[t.id];
          return copy;
        }
        return { ...prev, [t.id]: next };
      });
    }, 1000);
  };

  if (!loaded) {
    return (
      <div className="p-4 space-y-3.5">
        <Sk c="h-28" /><Sk c="h-48" /><Sk c="h-20" /><Sk c="h-20" />
      </div>
    );
  }

  const nDone = tasks.filter(lock).length;
  const pct = tasks.length ? Math.round((nDone / tasks.length) * 100) : 0;
  const avail = tasks.filter((t) => !lock(t)).reduce((a, t) => a + Number(t.reward || 0), 0);
  const hasVisibleSponsor = ADSGRAM_ENABLED && ADSGRAM_BLOCKS.some((id) => !emptyBlocks[id]);
  const weekly = STREAK_REWARDS.reduce((a, b) => a + b, 0);
  const CR = 22, CC = 2 * Math.PI * CR;

  const group = (title, Icn, accentLabel, filterFn) => {
    const list = tasks.filter(filterFn);
    const tone = TONE[title] || 'emerald';
    if (!list.length) return null;
    return (
      <div key={title} className="space-y-2.5">
        <Sec i={Icn} t={title} r={accentLabel} c={tone} />
        <div className="space-y-2.5">
          {list.map((t) => {
            const locked = lock(t);
            const secs = timers[t.id];
            const isReady = ready[t.id] === 'ok';
            const RowIcon = platIcon(t.url, Icn);
            return (
              <div key={t.id} className={`relative overflow-hidden rounded-2xl p-3.5 border flex items-center gap-3.5 transition ${locked ? 'bg-slate-50 border-slate-200/70' : 'bg-white border-slate-200 shadow-card'}`}>
                <div className={`w-11 h-11 rounded-xl grid place-items-center shrink-0 border ${locked ? 'bg-slate-100 border-slate-200 text-slate-400' : `border-transparent text-white ${GRAD[tone]}`}`}>
                  {locked ? <Check size={18} /> : <RowIcon size={18} />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-[13px] font-semibold truncate ${locked ? 'text-slate-500' : 'text-ink'}`}>{t.title}</p>
                  {t.description && <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{t.description}</p>}
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-100 text-[11px] font-bold num text-emerald-700"><Zap size={10} />+{f(t.reward)} HNR</span>
                    {t.type === 'ad' && <span className="text-[10px] font-medium text-slate-400">1h cooldown</span>}
                    {t.type === 'daily' && <span className="text-[10px] font-medium text-slate-400">24h reset</span>}
                  </div>
                </div>
                {locked ? (
                  <Pill c="green"><CheckCircle2 size={11} />Done</Pill>
                ) : t.url && !isReady ? (
                  <button disabled={!!secs} onClick={() => go(t)}
                    className={`shrink-0 min-w-[74px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition active:scale-95 ${secs ? 'bg-emerald-50 border border-emerald-200 text-emerald-700 num' : 'bg-g-violet text-white shadow-glow-violet hover:brightness-105'}`}>
                    {secs ? <><Clock size={12} />{secs}s</> : <>Open <ExternalLink size={12} /></>}
                  </button>
                ) : (
                  <button onClick={() => claim(t)} className="btn-primary shrink-0 !px-4 !py-2 !text-xs">Claim</button>
                )}
                {!!secs && <span className="absolute bottom-0 left-0 h-0.5 bg-emerald-500 transition-all duration-1000 ease-linear" style={{ width: `${((15 - secs) / 15) * 100}%` }} />}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="p-4 space-y-5 pb-24">
      {AdModal}

      {/* Quest summary */}
      <div className="card p-4 flex items-center gap-4">
        <div className="relative w-14 h-14 shrink-0">
          <svg viewBox="0 0 56 56" className="w-full h-full -rotate-90" fill="none"><defs><linearGradient id="qg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#10B981"/><stop offset="1" stopColor="#8B5CF6"/></linearGradient></defs>
            <circle cx="28" cy="28" r={CR} stroke="#E8EDEC" strokeWidth="5" />
            <circle cx="28" cy="28" r={CR} stroke="url(#qg)" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(CC * pct) / 100} ${CC}`} style={{ transition: 'stroke-dasharray .6s ease' }} />
          </svg>
          <Trophy size={16} className="absolute inset-0 m-auto text-violet-600" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="lbl">Quests completed</p>
          <p className="num text-2xl font-bold leading-tight mt-0.5">{nDone}<span className="text-sm font-medium text-slate-400"> / {tasks.length}</span></p>
          <p className="text-[10px] text-slate-400 mt-0.5">{pct}% · resets 00:00 UTC</p>
        </div>
        <div className="text-right">
          <p className="lbl">Unclaimed pool</p>
          <p className="num text-xl font-bold text-emerald-600 mt-0.5">+{f(avail)}</p>
          <p className="text-[10px] font-semibold text-slate-400">HNR</p>
        </div>
      </div>

      {/* 7-day check-in */}
      <div className="card p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-g-amber shadow-glow-amber grid place-items-center text-white"><Flame size={17} /></div>
            <div>
              <h2 className="text-sm leading-none">7-Day Check-in</h2>
              <p className="text-[11px] text-slate-500 mt-1">Earn up to <span className="num font-semibold">{f(weekly)}</span> HNR weekly</p>
            </div>
          </div>
          <Pill c="amber"><span className="num">Day {checkin.streak}/7</span></Pill>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {STREAK_REWARDS.map((pts, idx) => {
            const day = idx + 1;
            const past = day <= checkin.streak && (checkin.claimed_today || day < checkin.next_day);
            const current = !checkin.claimed_today && day === checkin.next_day;
            const isFinal = day === 7;
            return (
              <div key={day} className={`relative rounded-xl pt-2 pb-2.5 text-center border transition ${
                past ? 'bg-g-emerald border-emerald-500 text-white shadow-glow-emerald'
                : current ? 'bg-white border-violet-500 text-violet-700 ring-4 ring-violet-500/[0.15] -translate-y-1 shadow-glow-violet animate-bump'
                : isFinal ? 'bg-amber-50 border-amber-300 text-amber-700'
                : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                {isFinal && <Crown size={9} className="absolute top-1 right-1 opacity-70" />}
                <p className="text-[9px] uppercase font-semibold tracking-wider opacity-75">D{day}</p>
                <div className="h-4 grid place-items-center mt-1">
                  {past ? <Check size={13} strokeWidth={2.5} /> : <span className="num text-[11px] font-bold">{pts}</span>}
                </div>
              </div>
            );
          })}
        </div>

        {checkin.claimed_today ? (
          <div className="inset w-full py-2.5 px-3.5 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold"><CheckCircle2 size={14} /> Checked in today</span>
            <span className="inline-flex items-center gap-1.5 text-slate-500 num text-[11px] font-medium"><Clock size={12} /> Next in {utcLeft}</span>
          </div>
        ) : (
          <button disabled={claimingStreak} onClick={claimStreak} className="btn-amber w-full !py-3">
            {claimingStreak ? 'Claiming…' : `Claim Day ${checkin.next_day} bonus (+${STREAK_REWARDS[(checkin.next_day - 1) % 7]} HNR)`}
          </button>
        )}
      </div>

      <AdChest ad={triggerRewardedAd} onDone={load} />
      <LuckySpin ad={triggerRewardedAd} onDone={load} />

      {/* MyLead Offerwall */}
      <div className="card p-4 relative overflow-hidden border border-violet-200">
        <div className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-g-violet" />
        <div className="flex items-center gap-3.5 pl-1">
          <div className="w-11 h-11 rounded-xl bg-g-violet shadow-glow-violet grid place-items-center text-white shrink-0">
            <Sparkles size={19} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-[13px] font-bold text-ink truncate">Offerwall Tasks</p>
              <span className="px-1.5 py-0.5 rounded bg-violet-100 text-violet-700 text-[9px] font-bold uppercase">Hot</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">Install apps &amp; play games for big HNR</p>
            <div className="flex items-center gap-2 mt-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-100 text-[11px] font-bold num text-emerald-700">
                <Zap size={10} />Up to +9,000 HNR
              </span>
              <span className="text-[10px] font-medium text-slate-400">Auto-credit</span>
            </div>
          </div>
          <button
            onClick={() => setShowWall(true)}
            className="shrink-0 px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 bg-g-violet text-white shadow-glow-violet hover:brightness-105 active:scale-95 transition"
          >
            Offers
          </button>
        </div>
      </div>

      {showWall && createPortal(
        <div className="fixed inset-0 z-[999] bg-white flex flex-col">
          <div className="px-3.5 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-white shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-g-violet grid place-items-center text-white shrink-0">
                <Sparkles size={15} />
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-ink leading-tight truncate">Offerwall Tasks</p>
                <p className="text-[10px] text-slate-500 truncate">Complete tasks · Auto-credit HNR</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={openOfferwall}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 bg-violet-50 border border-violet-200 text-violet-700 active:scale-95 transition"
              >
                Browser <ExternalLink size={11} />
              </button>
              <button
                onClick={() => setShowWall(false)}
                className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 grid place-items-center active:scale-95 transition"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>
          </div>
          <div className="flex-1 relative bg-slate-50 overflow-hidden">
            <div className="absolute inset-0 grid place-items-center text-xs text-slate-400 pointer-events-none">
              Loading offers…
            </div>
            <iframe
              title="HanuraCoin Offerwall"
              src={(() => {
                const id = window.Telegram?.WebApp?.initDataUnsafe?.user?.id;
                return id ? `${MYLEAD_OFFERWALL_URL}?player_id=${id}` : MYLEAD_OFFERWALL_URL;
              })()}
              sandbox="allow-top-navigation allow-scripts allow-same-origin allow-popups allow-forms allow-popups-to-escape-sandbox"
              className="relative z-10 w-full h-full border-0 bg-white block"
              style={{ WebkitOverflowScrolling: 'touch' }}
            />
          </div>
        </div>,
        document.body
      )}

      {/* AdsGram sponsored partner tasks (4 blocks: 62926 - 62929) */}
      {hasVisibleSponsor && (
        <div className="space-y-2.5">
          <Sec i={Sparkles} t="Sponsored Partner Tasks" r="Instant credit" />
          <div className="space-y-2.5">
            {ADSGRAM_BLOCKS.map((id) => (
              <AdsgramTaskRow key={id} blockId={id} onRewarded={load} onEmpty={handleBlockEmpty} />
            ))}
          </div>
        </div>
      )}

      {/* Task groups */}
      {group('Daily Rewards', CalendarCheck, 'Resets every 24h', (t) => t.type === 'daily' && !t.url)}
      {group('Watch Ad Bonus', Play, 'Repeatable hourly', (t) => t.type === 'ad')}
      {group('Partner & Social Quests', Globe, 'One-time bonus', (t) => !!t.url && t.type !== 'ad')}

      {tasks.length === 0 && (
        <div className="card p-8 text-center"><p className="text-xs text-slate-400">New quests dropping soon.</p></div>
      )}

      {/* Live top 10 */}
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between px-1">
          <h2 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.11em] text-slate-500"><Crown size={13} className="text-amber-500" /> Top 10 Miners</h2>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-700"><Dot on /> LIVE</span>
        </div>
        <div className="card divide-y divide-slate-100 overflow-hidden">
          {leaders.length === 0 && <p className="p-5 text-center text-xs text-slate-400">Loading live rankings…</p>}
          {leaders.map((u) => {
            const top3 = u.rank <= 3;
            return (
              <div key={u.rank} className={`relative px-3.5 py-3 flex items-center gap-3 ${u.is_me ? 'bg-emerald-50/70' : ''}`}>
                {u.is_me && <span className="absolute inset-y-0 left-0 w-1 bg-emerald-500" />}
                <span className={`w-8 h-8 rounded-xl grid place-items-center num text-xs font-bold shrink-0 ${u.rank <= 3 ? 'hnr-rank-glow ' : ''}${u.rank === 1 ? 'bg-g-amber text-white shadow-glow-amber' : u.rank === 2 ? 'bg-gradient-to-br from-slate-300 to-slate-500 text-white' : u.rank === 3 ? 'bg-gradient-to-br from-orange-300 to-amber-700 text-white' : 'bg-slate-100 text-slate-500'}`}>
                  {u.rank === 1 ? <Crown size={14} /> : u.rank}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold truncate">
                    {u.name}
                    {u.is_me && <span className="ml-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 align-middle">YOU</span>}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-0.5">{u.verified_refs || 0} verified referrals</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="num text-[13px] font-bold text-ink">{f(u.points)}</p>
                  <p className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">HNR</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
