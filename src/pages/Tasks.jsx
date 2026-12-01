import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Trophy, CalendarCheck, Globe, Play, CheckCircle2, Clock,
  ExternalLink, Flame, Crown, Sparkles, ShieldCheck, Zap, Check
} from 'lucide-react';
import { sb } from '../lib/supabase';
import { openLink } from '../lib/tg';
import { useAds } from '../hooks/useAds.jsx';
import { Sk, f, toast } from '../components/ui.jsx';

const STREAK_REWARDS = [50, 100, 150, 200, 300, 400, 500];
const ADSGRAM_ENABLED = false;
const ADSGRAM_BLOCKS = ['task-62926', 'task-62927', 'task-62928', 'task-62929'];

function getUtcCountdown() {
  const now = new Date();
  const nextUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0);
  const diff = Math.max(0, Math.floor((nextUtc - now.getTime()) / 1000));
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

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
    <div className="rounded-2xl bg-white border border-emerald-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-3.5 relative overflow-hidden">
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
            className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 transition text-white text-xs font-semibold text-center cursor-pointer shadow-[0_2px_8px_-2px_rgba(5,150,105,0.4)]"
          >
            Start
          </div>
          <div
            slot="claim"
            className="py-2 px-3 rounded-xl bg-slate-900 text-white text-xs font-semibold text-center cursor-pointer active:scale-95 transition"
          >
            Claim
          </div>
          <div
            slot="done"
            className="py-1.5 px-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold text-center"
          >
            Done ✓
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
  const { triggerRewardedAd, AdModal } = useAds();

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
    const t = setInterval(() => setUtcLeft(getUtcCountdown()), 30000);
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

  const claimStreak = async () => {
    if (claimingStreak || checkin.claimed_today) return;
    setClaimingStreak(true);
    const { data, error } = await sb.rpc('claim_daily_checkin');
    setClaimingStreak(false);
    if (error) return toast('error', 'Check-in failed', error.message);
    toast('success', `Day ${data.streak} Checked In!`, `+${data.reward} HNR added`);
    load();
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
      <div className="p-4 space-y-4">
        <Sk c="h-28" /><Sk c="h-44" /><Sk c="h-20" /><Sk c="h-20" />
      </div>
    );
  }

  const nDone = tasks.filter(lock).length;
  const pct = tasks.length ? Math.round((nDone / tasks.length) * 100) : 0;
  const avail = tasks.filter((t) => !lock(t)).reduce((a, t) => a + Number(t.reward || 0), 0);
  const hasVisibleSponsor = ADSGRAM_ENABLED && ADSGRAM_BLOCKS.some((id) => !emptyBlocks[id]);

  const group = (title, Icn, accentLabel, filterFn) => {
    const list = tasks.filter(filterFn);
    if (!list.length) return null;
    return (
      <div key={title} className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.11em] text-slate-500">
            <Icn size={13} className="text-emerald-600" /> {title}
          </h2>
          {accentLabel && (
            <span className="text-[10px] font-medium text-slate-400">{accentLabel}</span>
          )}
        </div>
        <div className="space-y-2.5">
          {list.map((t) => {
            const locked = lock(t);
            const secs = timers[t.id];
            const isReady = ready[t.id] === 'ok';
            return (
              <div
                key={t.id}
                className={`rounded-2xl p-3.5 border transition flex items-center gap-3.5 ${
                  locked
                    ? 'bg-slate-50/90 border-slate-200/60 opacity-80'
                    : 'bg-white border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-emerald-300'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 border ${
                    locked
                      ? 'bg-slate-100 border-slate-200 text-slate-400'
                      : 'bg-emerald-50 border-emerald-200/80 text-emerald-600'
                  }`}
                >
                  {locked ? <Check size={17} /> : <Icn size={17} />}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-bold text-slate-900 truncate">{t.title}</p>
                  {t.description && (
                    <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{t.description}</p>
                  )}
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200/80 text-[11px] font-bold num text-emerald-700">
                      <Zap size={10} />+{f(t.reward)} HNR
                    </span>
                    {t.type === 'ad' && (
                      <span className="text-[10px] font-medium text-slate-400">1h cooldown</span>
                    )}
                    {t.type === 'daily' && (
                      <span className="text-[10px] font-medium text-slate-400">24h reset</span>
                    )}
                  </div>
                </div>

                {locked ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold shrink-0">
                    <CheckCircle2 size={12} /> Done
                  </span>
                ) : t.url && !isReady ? (
                  <button
                    disabled={!!secs}
                    onClick={() => go(t)}
                    className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                      secs
                        ? 'bg-emerald-50 border border-emerald-200 text-emerald-700 num'
                        : 'bg-slate-900 hover:bg-slate-800 text-white active:scale-95'
                    }`}
                  >
                    {secs ? <><Clock size={12} />{secs}s</> : <>Open <ExternalLink size={12} /></>}
                  </button>
                ) : (
                  <button
                    onClick={() => claim(t)}
                    className="shrink-0 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 transition text-white text-xs font-semibold shadow-[0_2px_8px_-2px_rgba(5,150,105,0.4)]"
                  >
                    Claim
                  </button>
                )}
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

      {/* Hero Quest Summary Card */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 via-emerald-600 to-emerald-700 text-white p-4 space-y-3.5 shadow-[0_10px_24px_-8px_rgba(5,150,105,0.45)]">
        <div className="pointer-events-none absolute -right-8 -top-8 w-32 h-32 rounded-full bg-white/10" />
        <div className="relative flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 grid place-items-center text-white">
              <Trophy size={20} />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-100">
                Quests Progress
              </p>
              <p className="num text-2xl font-bold leading-tight mt-0.5">
                {nDone}<span className="text-sm font-medium text-emerald-100/80"> / {tasks.length}</span>
              </p>
            </div>
          </div>

          <div className="text-right">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-100">
              Unclaimed Pool
            </p>
            <p className="num text-xl font-bold leading-tight mt-0.5">
              +{f(avail)} <span className="text-[11px] font-semibold text-emerald-100">HNR</span>
            </p>
          </div>
        </div>

        <div className="relative space-y-1.5">
          <div className="h-1.5 rounded-full bg-black/20 overflow-hidden">
            <div
              className="h-full rounded-full bg-white transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] text-emerald-100 font-medium">
            <span>{pct}% completed</span>
            <span>Daily tasks reset at 00:00 UTC</span>
          </div>
        </div>
      </div>

      {/* 7-Day Daily Check-in Streak */}
      <div className="card p-4 space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 grid place-items-center text-emerald-600">
              <Flame size={16} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 leading-none">7-Day Check-in</h2>
              <p className="text-[11px] text-slate-500 mt-1">Earn up to 1,700 HNR weekly</p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold num text-emerald-700">
            Day {checkin.streak}/7
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {STREAK_REWARDS.map((pts, idx) => {
            const day = idx + 1;
            const past = day <= checkin.streak && (checkin.claimed_today || day < checkin.next_day);
            const current = !checkin.claimed_today && day === checkin.next_day;
            const isFinal = day === 7;
            return (
              <div
                key={day}
                className={`rounded-xl py-2 px-0.5 text-center border transition ${
                  past
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : current
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-800 ring-2 ring-emerald-500/20'
                    : isFinal
                    ? 'bg-emerald-50/50 border-emerald-200 text-emerald-800'
                    : 'bg-slate-50 border-slate-200/80 text-slate-500'
                }`}
              >
                <p className="text-[9px] uppercase font-bold tracking-wider opacity-80">D{day}</p>
                <p className="num text-[11px] font-bold mt-1">
                  {past ? '✓' : pts}
                </p>
              </div>
            );
          })}
        </div>

        {checkin.claimed_today ? (
          <div className="w-full py-2.5 px-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
              <CheckCircle2 size={14} /> Checked in today
            </span>
            <span className="inline-flex items-center gap-1 text-slate-500 num text-[11px] font-medium">
              <Clock size={12} /> Next in {utcLeft}
            </span>
          </div>
        ) : (
          <button
            disabled={claimingStreak}
            onClick={claimStreak}
            className="btn-primary w-full !py-2.5"
          >
            {claimingStreak
              ? 'Claiming…'
              : `Claim Day ${checkin.next_day} Bonus (+${STREAK_REWARDS[(checkin.next_day - 1) % 7]} HNR)`}
          </button>
        )}
      </div>

      {/* AdsGram Sponsored Partner Tasks (4 Blocks: 62926 - 62929) */}
      {hasVisibleSponsor && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.11em] text-slate-500">
              <Sparkles size={13} className="text-emerald-600" /> Sponsored Partner Tasks
            </h2>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
              <ShieldCheck size={11} /> Instant Credit
            </span>
          </div>
          <div className="space-y-2.5">
            {ADSGRAM_BLOCKS.map((id) => (
              <AdsgramTaskRow
                key={id}
                blockId={id}
                onRewarded={load}
                onEmpty={handleBlockEmpty}
              />
            ))}
          </div>
        </div>
      )}

      {/* Task Groups */}
      {group('Daily Rewards', CalendarCheck, 'Resets every 24h', (t) => t.type === 'daily' && !t.url)}
      {group('Watch Ad Bonus', Play, 'Repeatable hourly', (t) => t.type === 'ad')}
      {group('Partner & Social Quests', Globe, 'One-time bonus', (t) => !!t.url && t.type !== 'ad')}

      {tasks.length === 0 && (
        <div className="card p-8 text-center">
          <p className="text-xs text-slate-400">New quests dropping soon.</p>
        </div>
      )}

      {/* Live Top 10 Leaderboard */}
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between px-1">
          <h2 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.11em] text-slate-500">
            <Crown size={13} className="text-emerald-600" /> Top 10 Miners
          </h2>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-700">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> LIVE
          </span>
        </div>

        <div className="card divide-y divide-slate-100 overflow-hidden">
          {leaders.length === 0 && (
            <p className="p-5 text-center text-xs text-slate-400">Loading live rankings…</p>
          )}
          {leaders.map((u) => {
            const top3 = u.rank <= 3;
            return (
              <div
                key={u.rank}
                className={`px-3.5 py-3 flex items-center gap-3 ${
                  u.is_me ? 'bg-emerald-50/70' : ''
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-xl grid place-items-center num text-xs font-bold shrink-0 ${
                    u.rank === 1
                      ? 'bg-emerald-600 text-white'
                      : top3
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {u.rank}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {u.name}
                    {u.is_me && (
                      <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">
                        YOU
                      </span>
                    )}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    {u.verified_refs || 0} verified referrals
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="num text-xs font-bold text-emerald-700">{f(u.points)}</p>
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
