import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Trophy, CalendarCheck, Send, Gift, CheckCircle2, Clock,
  ExternalLink, Flame, Crown, Sparkles
} from 'lucide-react';
import { sb } from '../lib/supabase';
import { openLink } from '../lib/tg';
import { useAds } from '../hooks/useAds.jsx';
import { Ico, Pill, Sk, f, toast } from '../components/ui.jsx';

const STREAK_REWARDS = [50, 100, 150, 200, 300, 400, 500];
const ADSGRAM_TASK_BLOCK = 'task-62926';

export default function Tasks() {
  const [tasks, setTasks] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [done, setDone] = useState({});
  const [ready, setReady] = useState({});
  const [checkin, setCheckin] = useState({ streak: 0, claimed_today: false, next_day: 1 });
  const [claimingStreak, setClaimingStreak] = useState(false);
  const [leaders, setLeaders] = useState([]);
  const [agVisible, setAgVisible] = useState(true);
  const [agKey, setAgKey] = useState(0);
  const agRef = useRef(null);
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

  useEffect(() => { load(); }, [load]);

  // Attach AdsGram Task web-component events
  useEffect(() => {
    const el = agRef.current;
    if (!el) return;

    const onReward = async () => {
      const { data, error } = await sb.rpc('claim_adsgram_task');
      if (error) {
        toast('warn', 'Sponsored Task', error.message);
      } else {
        toast('success', 'Sponsored Task Complete!', `+${data?.reward || 200} HNR added`);
        load();
        setTimeout(() => setAgKey((k) => k + 1), 1200);
      }
    };
    const onEmpty = () => setAgVisible(false);

    el.addEventListener('reward', onReward);
    el.addEventListener('onBannerNotFound', onEmpty);
    el.addEventListener('onError', onEmpty);
    return () => {
      el.removeEventListener('reward', onReward);
      el.removeEventListener('onBannerNotFound', onEmpty);
      el.removeEventListener('onError', onEmpty);
    };
  }, [loaded, agKey, agVisible, load]);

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
      else toast('success', 'Task complete!', `+${t.reward} Pts added`);
      load();
    });

  const go = (t) => {
    openLink(t.url);
    setReady((r) => ({ ...r, [t.id]: 'wait' }));
    toast('warn', 'Verifying task…', 'Claim unlocks in 15 seconds');
    setTimeout(() => {
      setReady((r) => ({ ...r, [t.id]: 'ok' }));
      toast('success', 'Ready to claim', t.title);
    }, 15000);
  };

  if (!loaded) {
    return (
      <div className="p-4 space-y-4">
        <Sk c="h-24" /><Sk c="h-36" /><Sk c="h-20" /><Sk c="h-20" />
      </div>
    );
  }

  const nDone = tasks.filter(lock).length;
  const avail = tasks.filter((t) => !lock(t)).reduce((a, t) => a + Number(t.reward || 0), 0);

  const group = (title, Icn, filterFn) => {
    const list = tasks.filter(filterFn);
    if (!list.length) return null;
    return (
      <div key={title} className="space-y-2">
        <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-1">
          <Icn size={13} className="text-emerald-400" /> {title}
        </h2>
        <div className="space-y-2">
          {list.map((t) => {
            const locked = lock(t);
            const st = ready[t.id];
            return (
              <div key={t.id} className="card p-3.5 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{t.title}</p>
                  {t.description && (
                    <p className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">{t.description}</p>
                  )}
                  <span className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-bold num text-emerald-400">
                    +{f(t.reward)} HNR
                  </span>
                </div>
                {locked ? (
                  <Pill c="green"><CheckCircle2 size={12} />Claimed</Pill>
                ) : t.url && st !== 'ok' ? (
                  <button
                    disabled={st === 'wait'}
                    onClick={() => go(t)}
                    className="btn-soft shrink-0 !px-3 !py-2 !text-xs"
                  >
                    {st === 'wait' ? <><Clock size={12} />15s…</> : <>Start <ExternalLink size={12} /></>}
                  </button>
                ) : (
                  <button onClick={() => claim(t)} className="btn-primary shrink-0 !px-3.5 !py-2 !text-xs">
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

      {/* Top Stats */}
      <div className="card p-4 flex items-center gap-3">
        <Ico i={Trophy} c="emerald" />
        <div className="flex-1">
          <p className="lbl">Tasks Done</p>
          <p className="num text-xl font-bold text-white">
            {nDone}<span className="text-sm text-slate-500">/{tasks.length}</span>
          </p>
        </div>
        <div className="text-right">
          <p className="lbl">Available</p>
          <p className="num text-xl font-bold text-emerald-400">+{f(avail)}</p>
        </div>
      </div>

      {/* 7-Day Daily Check-in Streak */}
      <div className="card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame size={16} className="text-emerald-400" />
            <h2 className="text-sm font-semibold text-white">7-Day Check-in Streak</h2>
          </div>
          <span className="text-[11px] font-semibold num text-emerald-400">
            Day {checkin.streak}/7
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {STREAK_REWARDS.map((pts, idx) => {
            const day = idx + 1;
            const past = day <= checkin.streak && (checkin.claimed_today || day < checkin.next_day);
            const current = !checkin.claimed_today && day === checkin.next_day;
            return (
              <div
                key={day}
                className={`rounded-xl py-2 px-1 text-center border transition ${
                  past
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : current
                    ? 'bg-emerald-500/10 border-emerald-400 text-white'
                    : 'bg-white/[0.02] border-white/[0.06] text-slate-500'
                }`}
              >
                <p className="text-[9px] uppercase font-semibold">D{day}</p>
                <p className="num text-[11px] font-bold mt-0.5">{past ? '✓' : pts}</p>
              </div>
            );
          })}
        </div>

        <button
          disabled={checkin.claimed_today || claimingStreak}
          onClick={claimStreak}
          className="btn-primary w-full !py-2.5 !text-xs"
        >
          {checkin.claimed_today
            ? 'Checked in for today — come back tomorrow'
            : `Claim Day ${checkin.next_day} Reward (+${STREAK_REWARDS[(checkin.next_day - 1) % 7]} HNR)`}
        </button>
      </div>

      {/* AdsGram Live Sponsored Task (Block: task-62926) */}
      {agVisible && (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <Sparkles size={13} className="text-emerald-400" /> Sponsored Partner Task
            </h2>
            <span className="text-[10px] font-bold text-emerald-400">INSTANT REWARD</span>
          </div>
          <div className="card p-3.5 border-emerald-500/25">
            <adsgram-task
              key={agKey}
              ref={agRef}
              data-block-id={ADSGRAM_TASK_BLOCK}
              data-debug="false"
            >
              <span slot="reward" className="text-xs font-bold num text-emerald-400">+200 HNR</span>
              <div
                slot="button"
                className="px-3 py-1.5 rounded-lg bg-emerald-500 text-black text-xs font-bold text-center cursor-pointer"
              >
                Start
              </div>
              <div
                slot="claim"
                className="px-3 py-1.5 rounded-lg bg-emerald-400 text-black text-xs font-bold text-center cursor-pointer"
              >
                Claim
              </div>
              <div
                slot="done"
                className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 text-xs font-semibold text-center"
              >
                Done ✓
              </div>
            </adsgram-task>
          </div>
        </div>
      )}

      {/* Task Groups */}
      {group('Daily Rewards', CalendarCheck, (t) => t.type === 'daily' && !t.url)}
      {group('Watch Ad Bonus', Gift, (t) => t.type === 'ad')}
      {group('Partner & Social Tasks', Send, (t) => !!t.url && t.type !== 'ad')}

      {tasks.length === 0 && (
        <p className="text-center text-sm text-slate-500 py-6">No extra tasks yet — check back soon.</p>
      )}

      {/* Live Top 10 Leaderboard */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <Crown size={13} className="text-emerald-400" /> Top 10 Miners (Live)
          </h2>
          <span className="text-[10px] text-slate-500">Real-time ranking</span>
        </div>
        <div className="card divide-y divide-white/[0.06]">
          {leaders.length === 0 && (
            <p className="p-4 text-center text-xs text-slate-500">Leaderboard loading…</p>
          )}
          {leaders.map((u) => (
            <div
              key={u.rank}
              className={`px-3.5 py-2.5 flex items-center gap-3 ${u.is_me ? 'bg-emerald-500/10' : ''}`}
            >
              <span
                className={`w-6 h-6 rounded-lg grid place-items-center num text-xs font-bold ${
                  u.rank <= 3
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    : 'bg-white/[0.04] text-slate-400'
                }`}
              >
                {u.rank}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {u.name} {u.is_me && <span className="text-emerald-400">(You)</span>}
                </p>
                <p className="text-[10px] text-slate-500">{u.verified_refs || 0} verified refs</p>
              </div>
              <p className="num text-xs font-bold text-emerald-400">{f(u.points)} HNR</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
