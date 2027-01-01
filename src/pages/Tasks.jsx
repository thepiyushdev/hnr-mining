import HomeCashTasks from '../components/HomeCashTasks.jsx';
import ProfileTasks from '../components/ProfileTasks.jsx';
import AdChest from '../components/AdChest.jsx';
import CreatorTasks from '../components/CreatorTasks.jsx';
import LuckySpin from '../components/LuckySpin.jsx';
import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Trophy, CalendarCheck, Globe, Play, CheckCircle2, Clock,
  ExternalLink, X, Flame, Crown, Sparkles, ShieldCheck, Zap, Check, Send, Twitter, Youtube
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
const task3dIcon = (t) => {
  const u = (t.url || '').toLowerCase();
  const title = (t.title || '').toLowerCase();
  if (t.type === 'daily') return '/ui/icon_calendar.webp';
  if (t.type === 'ad') return title.includes('turbo') ? '/ui/icon_boost.webp' : '/ui/icon_ad.webp';
  if (u.includes('t.me') || title.includes('bot') || title.includes('telegram')) return '/ui/icon_telegram.webp';
  return '/ui/icon_partner.webp';
};
const platIcon = (url, fallback) => {
  const u = (url || '').toLowerCase();
  if (u.includes('t.me')) return Send;
  if (/x\.com|twitter/.test(u)) return Twitter;
  if (u.includes('youtu')) return Youtube;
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

export default function Tasks({ goTab }) {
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
                <div className="relative w-12 h-12 shrink-0">
                  <span className="w-12 h-12 rounded-2xl overflow-hidden border-2 border-[#E5E5E5] bg-white block">
                    <img src={task3dIcon(t)} alt="" loading="lazy" decoding="async" className={`w-full h-full object-cover scale-[1.08] ${locked ? 'opacity-65' : ''}`} />
                  </span>
                  {locked && (
                    <span className="duo-solid absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#58CC02] border-2 border-white grid place-items-center text-white">
                      <Check size={11} strokeWidth={3.2} />
                    </span>
                  )}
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
    <div className="p-4 space-y-4 pb-24">
      {AdModal}
      <HomeCashTasks onGoCash={() => goTab?.('Wallet')} />

      <ProfileTasks onDone={load} />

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
                  {u.rank === 1 ? 1 : u.rank}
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
