import { useEffect, useState, useRef, useCallback } from 'react';
import { Check, Clock, AlertTriangle, RefreshCw, Sparkles, Zap, ArrowRight, CheckCircle2 } from 'lucide-react';
import { toast } from './ui.jsx';

const DAILY_LIMIT = 10;
const REWARD_CASH = 10;
const MIN_STAY_SEC = 30;
const ADSGRAM_BLOCKS = ['task-64355', 'task-62926', 'task-62927', 'task-62928', 'task-62929'];

export default function HomeCashTasks({ onGoCash }) {
  const [completedSlots, setCompletedSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [providerMode, setProviderMode] = useState(null); // null = auto per slot
  const [adsgramFailed, setAdsgramFailed] = useState(false);
  const [tadsFailed, setTadsFailed] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [statusMsg, setStatusMsg] = useState(null); // { type: 'info'|'warn'|'ok', text }
  const [crediting, setCrediting] = useState(false);

  const taskRef = useRef(null);
  const attemptRef = useRef({
    active: false,
    slot: 0,
    provider: 'adsgram',
    startedAt: 0,
    leftAt: 0,
    stayVerified: false,
    adsgramRewarded: false,
    completing: false,
  });

  const callHub = useCallback(async (payload) => {
    const initData = window.Telegram?.WebApp?.initData || '';
    const r = await fetch('/api/offer-hub', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({ initData, ...payload }),
    });
    return r.json();
  }, []);

  const loadStatus = useCallback(async () => {
    try {
      const j = await callHub({ action: 'home_tasks_status' });
      if (j?.ok) {
        setCompletedSlots(Array.isArray(j.completed_slots) ? j.completed_slots : []);
      }
    } catch {}
    setLoading(false);
  }, [callHub]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  // Next uncompleted slot (1..10)
  const doneSet = new Set(completedSlots);
  let currentSlot = null;
  for (let s = 1; s <= DAILY_LIMIT; s++) {
    if (!doneSet.has(s)) {
      currentSlot = s;
      break;
    }
  }
  const allDone = !loading && currentSlot === null;

  // Slots 1-5 default AdsGram (with Tads fallback), Slots 6-10 default Tads (with AdsGram fallback)
  const defaultProvider = currentSlot && currentSlot <= 5 ? 'adsgram' : 'tads';
  let activeProvider = providerMode || defaultProvider;
  if (activeProvider === 'adsgram' && adsgramFailed && !tadsFailed) activeProvider = 'tads';
  if (activeProvider === 'tads' && tadsFailed && !adsgramFailed) activeProvider = 'adsgram';

  const activeBlockId = currentSlot
    ? ADSGRAM_BLOCKS[(currentSlot - 1) % ADSGRAM_BLOCKS.length]
    : ADSGRAM_BLOCKS[0];

  const resetAttempt = useCallback(() => {
    attemptRef.current = {
      active: false,
      slot: 0,
      provider: activeProvider,
      startedAt: 0,
      leftAt: 0,
      stayVerified: false,
      adsgramRewarded: false,
      completing: false,
    };
  }, [activeProvider]);

  const startAttempt = useCallback((provider, markLeftNow = false) => {
    if (!currentSlot) return;
    const a = attemptRef.current;
    if (a.active && a.slot === currentSlot && a.provider === provider) {
      if (markLeftNow && !a.leftAt) a.leftAt = Date.now();
      return;
    }
    const now = Date.now();
    attemptRef.current = {
      active: true,
      slot: currentSlot,
      provider,
      startedAt: now,
      leftAt: markLeftNow ? now : 0,
      stayVerified: false,
      adsgramRewarded: false,
      completing: false,
    };
    setStatusMsg({
      type: 'info',
      text: `Task #${currentSlot} started! Join & stay for at least ${MIN_STAY_SEC}s, then return for auto-credit.`,
    });
    callHub({ action: 'home_task_start', slot: currentSlot, provider }).catch(() => {});
  }, [currentSlot, callHub]);

  const completeAttempt = useCallback(async (slot, awaySec) => {
    const a = attemptRef.current;
    if (a.completing) return;
    a.completing = true;
    setCrediting(true);
    try {
      const j = await callHub({
        action: 'home_task_complete',
        slot,
        away_seconds: awaySec,
      });
      if (j?.ok) {
        setCompletedSlots((prev) => (prev.includes(slot) ? prev : [...prev, slot].sort((x, y) => x - y)));
        setStatusMsg({
          type: 'ok',
          text: `Task #${slot} verified! +${REWARD_CASH} Cash Coins auto-credited.`,
        });
        toast('success', `+${REWARD_CASH} Cash Coins!`, `Task #${slot} auto-credited to Cash Vault`);
        resetAttempt();
        setAdsgramFailed(false);
        setTadsFailed(false);
        setProviderMode(null);
        setRetryKey((k) => k + 1);
      } else {
        setStatusMsg({
          type: 'warn',
          text: j?.error || 'Verification failed. Stay 30+ seconds and try again.',
        });
        toast('warn', 'Not Completed', j?.error || 'Stay at least 30 seconds before returning.');
        resetAttempt();
        setRetryKey((k) => k + 1);
      }
    } catch {
      setStatusMsg({ type: 'warn', text: 'Network error while verifying. Try again.' });
      resetAttempt();
    } finally {
      setCrediting(false);
    }
  }, [callHub, resetAttempt]);

  // Strict 30-second away detector (visibilitychange + focus/blur + Telegram WebApp activated/deactivated)
  useEffect(() => {
    const onLeave = () => {
      const a = attemptRef.current;
      if (a.active && !a.leftAt && !a.stayVerified) {
        a.leftAt = Date.now();
      }
    };

    const onReturn = () => {
      const a = attemptRef.current;
      if (!a.active || !a.leftAt || a.completing || a.stayVerified) return;

      const awayMs = Date.now() - a.leftAt;
      // Ignore <1.2s micro-glitches while Telegram is switching views
      if (awayMs < 1200) return;

      const awaySec = Math.floor(awayMs / 1000);
      if (awaySec < MIN_STAY_SEC) {
        const failedSlot = a.slot;
        resetAttempt();
        callHub({ action: 'home_task_abort', slot: failedSlot }).catch(() => {});
        const msg = `Returned in ${awaySec}s / ${MIN_STAY_SEC}s! Task not counted — stay & join for 30+ seconds.`;
        setStatusMsg({ type: 'warn', text: msg });
        toast('warn', 'Returned Too Early', msg);
        setRetryKey((k) => k + 1);
        return;
      }

      // >= 30 seconds away confirmed!
      a.stayVerified = true;
      if (a.provider === 'tads') {
        completeAttempt(a.slot, awaySec);
      } else if (a.provider === 'adsgram') {
        if (a.adsgramRewarded) {
          completeAttempt(a.slot, awaySec);
        } else {
          setStatusMsg({
            type: 'ok',
            text: `30s stay verified (${awaySec}s)! Tap Claim on the task below to verify join & auto-credit.`,
          });
        }
      }
    };

    const handleVis = () => {
      if (document.visibilityState === 'hidden') onLeave();
      else onReturn();
    };

    document.addEventListener('visibilitychange', handleVis);
    window.addEventListener('blur', onLeave);
    window.addEventListener('focus', onReturn);

    const tg = window.Telegram?.WebApp;
    tg?.onEvent?.('deactivated', onLeave);
    tg?.onEvent?.('activated', onReturn);

    return () => {
      document.removeEventListener('visibilitychange', handleVis);
      window.removeEventListener('blur', onLeave);
      window.removeEventListener('focus', onReturn);
      tg?.offEvent?.('deactivated', onLeave);
      tg?.offEvent?.('activated', onReturn);
    };
  }, [callHub, completeAttempt, resetAttempt]);

  // AdsGram <adsgram-task> event listeners
  useEffect(() => {
    if (allDone || loading || activeProvider !== 'adsgram') return;
    const el = taskRef.current;
    if (!el) return;

    const handleReward = () => {
      const a = attemptRef.current;
      const now = Date.now();
      const baseTime = a.leftAt || a.startedAt || now;
      const elapsedSec = Math.floor((now - baseTime) / 1000);

      if (!a.active || (!a.stayVerified && elapsedSec < MIN_STAY_SEC)) {
        const failedSlot = a.slot || currentSlot;
        resetAttempt();
        if (failedSlot) callHub({ action: 'home_task_abort', slot: failedSlot }).catch(() => {});
        const msg = `Too fast (${Math.max(0, elapsedSec)}s / ${MIN_STAY_SEC}s)! Stay 30+ seconds on the task before claiming.`;
        setStatusMsg({ type: 'warn', text: msg });
        toast('warn', 'Min 30s Required', msg);
        setRetryKey((k) => k + 1);
        return;
      }

      a.adsgramRewarded = true;
      completeAttempt(a.slot || currentSlot, Math.max(MIN_STAY_SEC, elapsedSec));
    };

    const handleFail = () => setAdsgramFailed(true);

    el.addEventListener('reward', handleReward);
    el.addEventListener('onBannerNotFound', handleFail);
    el.addEventListener('onError', handleFail);
    el.addEventListener('onTooLongSession', handleFail);

    return () => {
      el.removeEventListener('reward', handleReward);
      el.removeEventListener('onBannerNotFound', handleFail);
      el.removeEventListener('onError', handleFail);
      el.removeEventListener('onTooLongSession', handleFail);
    };
  }, [allDone, loading, activeProvider, currentSlot, retryKey, callHub, completeAttempt, resetAttempt]);

  // Tads.me #13904 loader
  useEffect(() => {
    if (allDone || loading || activeProvider !== 'tads' || tadsFailed) return;
    let cancelled = false;
    const container = document.getElementById('tads-container-13904');
    if (container) container.innerHTML = '';

    const loadTads = () => {
      if (cancelled) return;
      if (!window.tads?.ads?.init) {
        setTadsFailed(true);
        return;
      }
      try {
        const ctrl = window.tads.ads.init({
          id: '13904',
          type: 'STATIC',
          debug: false,
          onClickReward: () => {
            // Do NOT credit immediately — arm 30s stay check!
            startAttempt('tads', true);
          },
          onAdsNotFound: () => {
            if (!cancelled) setTadsFailed(true);
          },
        });
        if (ctrl?.loadAd) {
          ctrl
            .loadAd()
            .then(() => {
              if (!cancelled && ctrl?.showAd) return ctrl.showAd();
            })
            .catch(() => {
              if (!cancelled) setTadsFailed(true);
            });
        }
      } catch {
        if (!cancelled) setTadsFailed(true);
      }
    };

    const t = setTimeout(loadTads, 180);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [allDone, loading, activeProvider, tadsFailed, currentSlot, retryKey, startAttempt]);

  const doneCount = completedSlots.length;
  const earnedToday = doneCount * REWARD_CASH;

  return (
    <div className="px-4 pb-5">
      <div className="duo-card bg-white border-2 border-[#D4F0BC] p-3.5 space-y-3">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="flex items-center gap-1.5 text-[13px] font-black text-[#2B2B2B]">
              <Zap size={15} className="text-[#58CC02]" /> Daily Cash Tasks
              <span className="px-2 py-0.5 rounded-full bg-[#E6F9D5] border border-[#BCEE8E] text-[10.5px] font-black text-[#46A302] num">
                {doneCount}/{DAILY_LIMIT}
              </span>
            </p>
            <p className="text-[11px] font-bold text-[#666666] mt-0.5">
              +{REWARD_CASH} Cash Coins per task · Earned today: <b className="text-[#46A302] num">+{earnedToday}</b>
            </p>
          </div>
          {onGoCash && (
            <button
              type="button"
              onClick={onGoCash}
              className="px-2.5 py-1.5 rounded-xl bg-[#F3FCEE] border border-[#CBEFA9] text-[#46A302] text-[11px] font-black inline-flex items-center gap-1 shrink-0 active:scale-95 transition"
            >
              Vault <ArrowRight size={12} />
            </button>
          )}
        </div>

        {/* 10-Slot Progress Strip */}
        <div className="grid grid-cols-10 gap-1">
          {Array.from({ length: DAILY_LIMIT }, (_, i) => {
            const slot = i + 1;
            const done = doneSet.has(slot);
            const active = slot === currentSlot;
            return (
              <div
                key={slot}
                className={`h-6 rounded-lg grid place-items-center text-[10px] font-black num border transition ${
                  done
                    ? 'bg-[#58CC02] border-[#46A302] text-white'
                    : active
                    ? 'bg-[#FFF3D6] border-[#FF9600] text-[#B86800]'
                    : 'bg-[#F5F5F5] border-[#E5E5E5] text-[#999999]'
                }`}
              >
                {done ? <Check size={11} strokeWidth={3} /> : slot}
              </div>
            );
          })}
        </div>

        {/* Rule Pill */}
        <div className="rounded-xl bg-[#FFFBF2] border border-[#FFE1A8] px-3 py-2 flex items-start gap-2">
          <Clock size={14} className="text-[#FF9600] shrink-0 mt-0.5" />
          <p className="text-[11px] font-bold text-[#6B4E16] leading-snug">
            Open task, <b>join &amp; stay for 30+ seconds</b>, then return for instant <b>Auto-Credit (+10 Cash Coins)</b>. Returning before 30s cancels the task.
          </p>
        </div>

        {/* Live Status Banner */}
        {statusMsg && (
          <div
            className={`rounded-xl px-3 py-2 text-[11.5px] font-extrabold flex items-start gap-2 border ${
              statusMsg.type === 'warn'
                ? 'bg-[#FFF2F2] border-[#FECACA] text-[#B91C1C]'
                : statusMsg.type === 'ok'
                ? 'bg-[#E6F9D5] border-[#BCEE8E] text-[#357A00]'
                : 'bg-[#EEF8FF] border-[#BAE6FD] text-[#0369A1]'
            }`}
          >
            {statusMsg.type === 'warn' ? (
              <AlertTriangle size={14} className="shrink-0 mt-0.5" />
            ) : statusMsg.type === 'ok' ? (
              <CheckCircle2 size={14} className="shrink-0 mt-0.5" />
            ) : (
              <Sparkles size={14} className="shrink-0 mt-0.5" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* Active Task Box */}
        {loading ? (
          <div className="py-5 text-center text-[12px] font-bold text-[#888888]">
            Loading daily tasks…
          </div>
        ) : allDone ? (
          <div className="rounded-2xl bg-[#F3FCEE] border border-[#BCEE8E] p-4 text-center space-y-1">
            <p className="text-[14px] font-black text-[#46A302]">
              All 10/10 Daily Tasks Completed!
            </p>
            <p className="text-[11.5px] font-bold text-[#555555]">
              +100 Cash Coins credited today. Come back after 00:00 UTC for 10 fresh tasks.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#FAFAFA] border-2 border-[#EAEAEA] p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#555555]">
                Task #{currentSlot} of {DAILY_LIMIT} · {activeProvider === 'adsgram' ? 'AdsGram' : 'Tads'}
              </span>
              <button
                type="button"
                disabled={crediting}
                onClick={() => {
                  resetAttempt();
                  const next = activeProvider === 'adsgram' ? 'tads' : 'adsgram';
                  setAdsgramFailed(false);
                  setTadsFailed(false);
                  setProviderMode(next);
                  setRetryKey((k) => k + 1);
                }}
                className="text-[10.5px] font-black text-[#1CB0F6] inline-flex items-center gap-1"
              >
                <RefreshCw size={11} /> Switch Task
              </button>
            </div>

            {activeProvider === 'tads' ? (
              tadsFailed ? (
                <div className="py-4 text-center space-y-2">
                  <p className="text-[12px] font-bold text-[#666666]">
                    No Tads task available right now.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setTadsFailed(false);
                      setAdsgramFailed(false);
                      setProviderMode('adsgram');
                      setRetryKey((k) => k + 1);
                    }}
                    className="btn-soft !py-1.5 !px-3 !text-[11.5px]"
                  >
                    Try AdsGram Task
                  </button>
                </div>
              ) : (
                <div
                  onPointerDown={() => startAttempt('tads', false)}
                  onClick={() => startAttempt('tads', false)}
                  className="min-h-[68px]"
                >
                  <div id="tads-container-13904" />
                </div>
              )
            ) : adsgramFailed ? (
              <div className="py-4 text-center space-y-2">
                <p className="text-[12px] font-bold text-[#666666]">
                  No AdsGram task available right now.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setAdsgramFailed(false);
                    setTadsFailed(false);
                    setProviderMode('tads');
                    setRetryKey((k) => k + 1);
                  }}
                  className="btn-soft !py-1.5 !px-3 !text-[11.5px]"
                >
                  Try Tads Task
                </button>
              </div>
            ) : (
              <div
                onPointerDown={() => startAttempt('adsgram', false)}
                onClick={() => startAttempt('adsgram', false)}
                style={{
                  '--adsgram-task-font-size': '13px',
                  '--adsgram-task-icon-size': '42px',
                  '--adsgram-task-icon-title-gap': '10px',
                  '--adsgram-task-icon-border-radius': '12px',
                  '--adsgram-task-button-width': '84px',
                }}
              >
                <adsgram-task
                  key={`ag-${currentSlot}-${retryKey}`}
                  ref={taskRef}
                  data-block-id={activeBlockId}
                  class="block w-full text-[#2B2B2B]"
                >
                  <span slot="reward" className="text-[11px] font-black text-[#46A302]">
                    +{REWARD_CASH} Cash Coins
                  </span>
                  <div
                    slot="button"
                    className="px-3 py-1.5 rounded-xl bg-[#58CC02] text-white text-[11.5px] font-black text-center"
                  >
                    Open
                  </div>
                  <div
                    slot="claim"
                    className="px-3 py-1.5 rounded-xl bg-[#FF9600] text-white text-[11.5px] font-black text-center"
                  >
                    Claim
                  </div>
                  <div
                    slot="done"
                    className="px-3 py-1.5 rounded-xl bg-[#E6F9D5] text-[#46A302] text-[11.5px] font-black text-center"
                  >
                    Done
                  </div>
                </adsgram-task>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
