import { useEffect, useState, useRef, useCallback } from 'react';
import {
  Check,
  Clock,
  AlertTriangle,
  RefreshCw,
  Sparkles,
  Zap,
  ArrowRight,
  CheckCircle2,
  ShieldAlert,
  Loader2,
} from 'lucide-react';
import { toast } from './ui.jsx';

const DAILY_LIMIT = 10;
const REWARD_CASH = 10;
const MIN_STAY_SEC = 30;
const ADSGRAM_TASK_BLOCK_ID = 'task-64355';

function fastHash(str) {
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

function cleanUrlKey(raw) {
  if (!raw || typeof raw !== 'string') return '';
  try {
    const u = new URL(raw, window.location.origin);
    return `${u.hostname}${u.pathname}`.toLowerCase();
  } catch {
    return raw.split('?')[0].toLowerCase().slice(0, 100);
  }
}

function extractTadsFingerprint(container, payload) {
  const parts = [];
  let label = '';

  if (payload && typeof payload === 'object') {
    for (const k of ['id', 'adId', 'ad_id', 'campaignId', 'campaign_id', 'offerId', 'link', 'url', 'title']) {
      if (payload[k]) {
        const v = String(payload[k]).trim();
        parts.push(`${k}:${v.toLowerCase()}`);
        if (!label && (k === 'title' || k === 'id' || k === 'adId')) label = v.slice(0, 80);
      }
    }
  }

  if (container) {
    const dataNode = container.querySelector('[data-ad-id],[data-id],[data-campaign-id]');
    if (dataNode) {
      const did =
        dataNode.getAttribute('data-ad-id') ||
        dataNode.getAttribute('data-campaign-id') ||
        dataNode.getAttribute('data-id');
      if (did) parts.push(`did:${did.trim().toLowerCase()}`);
    }

    const img = container.querySelector('img');
    if (img?.src) parts.push(`img:${cleanUrlKey(img.src)}`);

    const a = container.querySelector('a[href]');
    if (a?.href) parts.push(`href:${cleanUrlKey(a.href)}`);

    const iframe = container.querySelector('iframe[src]');
    if (iframe?.src) parts.push(`if:${cleanUrlKey(iframe.src)}`);

    const rawText = (container.innerText || container.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();
    const normText = rawText
      .toLowerCase()
      .replace(/\b(open|start|join|go|visit|claim|ad|ads|sponsored|tads)\b/g, '')
      .replace(/[^a-z0-9\u0900-\u097f]+/g, ' ')
      .trim();

    if (normText.length >= 4) {
      parts.push(`txt:${normText.slice(0, 120)}`);
      if (!label) label = rawText.slice(0, 80);
    }
  }

  if (!parts.length) return { fp: '', label: '' };
  return { fp: `tads:${fastHash(parts.join('|'))}`, label };
}

export default function HomeCashTasks({ onGoCash }) {
  const [completedSlots, setCompletedSlots] = useState([]);
  const [doneFingerprints, setDoneFingerprints] = useState([]);
  const [cashBal, setCashBal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [providerMode, setProviderMode] = useState('adsgram'); // AdsGram primary (most reliable); Tads switchable
  const [adsgramFailed, setAdsgramFailed] = useState(false);
  const [tadsFailed, setTadsFailed] = useState(false);
  const [tadsLoading, setTadsLoading] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [statusMsg, setStatusMsg] = useState(null);
  const [duplicateAdVisible, setDuplicateAdVisible] = useState(false);
  const [crediting, setCrediting] = useState(false);
  const [tadsTimer, setTadsTimer] = useState(null); // ONLY for genuine Tads onClickReward

  const taskRef = useRef(null);
  const currentTadsMetaRef = useRef({ fp: '', label: '' });
  const doneFpSetRef = useRef(new Set());
  const lastTadsClickRef = useRef(0);
  const adsgramCreditingRef = useRef(false);

  const tadsAttemptRef = useRef({
    active: false,
    slot: 0,
    fp: '',
    label: '',
    startedAt: 0,
    startPromise: null,
    completing: false,
  });

  useEffect(() => {
    doneFpSetRef.current = new Set(doneFingerprints);
  }, [doneFingerprints]);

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
        setDoneFingerprints(Array.isArray(j.done_fingerprints) ? j.done_fingerprints : []);
        if (typeof j.offer_points === 'number') setCashBal(j.offer_points);
      }
    } catch {}
    setLoading(false);
  }, [callHub]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const doneSet = new Set(completedSlots);
  let currentSlot = null;
  for (let s = 1; s <= DAILY_LIMIT; s++) {
    if (!doneSet.has(s)) {
      currentSlot = s;
      break;
    }
  }
  const allDone = !loading && (currentSlot === null || completedSlots.length >= DAILY_LIMIT);

  let activeProvider = providerMode;
  if (activeProvider === 'tads' && tadsFailed && !adsgramFailed) activeProvider = 'adsgram';
  if (activeProvider === 'adsgram' && adsgramFailed && !tadsFailed) activeProvider = 'tads';

  const resetTadsAttempt = useCallback(() => {
    tadsAttemptRef.current = {
      active: false,
      slot: 0,
      fp: '',
      label: '',
      startedAt: 0,
      startPromise: null,
      completing: false,
    };
    setTadsTimer(null);
  }, []);

  const remountWidget = useCallback(() => {
    setReloading(true);
    setTimeout(() => {
      setRetryKey((k) => k + 1);
      setReloading(false);
    }, 180);
  }, []);

  // TADS ONLY: Armed strictly by real Tads SDK onClickReward (never on scroll/pointerdown!)
  const startTadsAttempt = useCallback(
    async (meta = { fp: '', label: '' }) => {
      if (!currentSlot || completedSlots.length >= DAILY_LIMIT) return;

      const fp = meta?.fp || '';
      const label = meta?.label || '';

      if (fp && doneFpSetRef.current.has(fp)) {
        resetTadsAttempt();
        setDuplicateAdVisible(true);
        const msg = 'You already completed this Tads task before! Tap Reload or Switch to AdsGram.';
        setStatusMsg({ type: 'warn', text: msg });
        toast('warn', 'Already Done Before', 'Load a different task for +10 Cash Coins.');
        return;
      }

      const a = tadsAttemptRef.current;
      if (a.active && a.slot === currentSlot) return;

      const now = Date.now();
      const startPromise = callHub({
        action: 'home_task_start',
        slot: currentSlot,
        provider: 'tads',
        fingerprint: fp,
        task_label: label,
      }).catch(() => null);

      tadsAttemptRef.current = {
        active: true,
        slot: currentSlot,
        fp,
        label,
        startedAt: now,
        startPromise,
        completing: false,
      };

      setTadsTimer({ slot: currentSlot, remaining: MIN_STAY_SEC, ready: false });
      setStatusMsg({
        type: 'info',
        text: `Tads Task #${currentSlot} opened! Stay on the task for 30 seconds, then return to claim.`,
      });

      const res = await startPromise;
      if (res && !res.ok) {
        resetTadsAttempt();
        setStatusMsg({ type: 'warn', text: res.error || 'Could not start task.' });
        if (res.duplicate) {
          setDuplicateAdVisible(true);
          if (fp) setDoneFingerprints((prev) => (prev.includes(fp) ? prev : [fp, ...prev]));
          toast('warn', 'Duplicate Task', res.error);
        } else if (res.limit_reached) {
          loadStatus();
        }
      }
    },
    [currentSlot, completedSlots.length, callHub, resetTadsAttempt, loadStatus]
  );

  const startTadsAttemptRef = useRef(startTadsAttempt);
  useEffect(() => {
    startTadsAttemptRef.current = startTadsAttempt;
  }, [startTadsAttempt]);

  const completeTadsAttempt = useCallback(
    async (slot) => {
      const a = tadsAttemptRef.current;
      if (!a.active || a.completing) return;
      a.completing = true;
      setCrediting(true);

      try {
        if (a.startPromise) await a.startPromise;
      } catch {}

      const elapsedSec = a.startedAt ? Math.floor((Date.now() - a.startedAt) / 1000) : 0;

      try {
        const j = await callHub({
          action: 'home_task_complete',
          slot,
          provider: 'tads',
          away_seconds: elapsedSec,
          fingerprint: a.fp || '',
          task_label: a.label || '',
        });

        if (j?.ok) {
          setCompletedSlots((prev) => (prev.includes(slot) ? prev : [...prev, slot].sort((x, y) => x - y)));
          if (typeof j.offer_points === 'number') setCashBal(j.offer_points);
          if (a.fp) setDoneFingerprints((prev) => (prev.includes(a.fp) ? prev : [a.fp, ...prev]));
          setDuplicateAdVisible(false);
          setStatusMsg({
            type: 'ok',
            text: `Task #${slot} verified! +${REWARD_CASH} Cash Coins added to Cash Mode Wallet.`,
          });
          toast('success', `+${REWARD_CASH} Cash Coins!`, `Cash Wallet: ${j.offer_points ?? ''} Coins`);
          resetTadsAttempt();
          remountWidget();
        } else if (j?.too_early) {
          const rem = Number(j.remaining || Math.max(1, MIN_STAY_SEC - elapsedSec));
          a.completing = false;
          setTadsTimer({ slot, remaining: rem, ready: false });
          setStatusMsg({ type: 'info', text: j.error || `Wait ${rem}s more, then tap Claim +10.` });
        } else {
          setStatusMsg({ type: 'warn', text: j?.error || 'Task not verified. Open a new task and stay 30s.' });
          if (j?.duplicate && a.fp) {
            setDoneFingerprints((prev) => (prev.includes(a.fp) ? prev : [a.fp, ...prev]));
            setDuplicateAdVisible(true);
          }
          toast('warn', j?.duplicate ? 'Already Done Before' : 'Not Credited', j?.error || 'Try a new task.');
          resetTadsAttempt();
          remountWidget();
        }
      } catch {
        a.completing = false;
        setStatusMsg({ type: 'warn', text: 'Network error — tap Claim +10 again.' });
      } finally {
        setCrediting(false);
      }
    },
    [callHub, resetTadsAttempt, remountWidget]
  );

  // ADSGRAM ONLY: Strictly triggered by official <adsgram-task> "reward" event (after real Open -> Claim)
  const completeAdsgramReward = useCallback(
    async (slot) => {
      if (!slot || adsgramCreditingRef.current) return;
      adsgramCreditingRef.current = true;
      setCrediting(true);

      try {
        const j = await callHub({
          action: 'home_task_complete',
          slot,
          provider: 'adsgram',
        });

        if (j?.ok) {
          setCompletedSlots((prev) => (prev.includes(slot) ? prev : [...prev, slot].sort((x, y) => x - y)));
          if (typeof j.offer_points === 'number') setCashBal(j.offer_points);
          setStatusMsg({
            type: 'ok',
            text: `Task #${slot} verified! +${REWARD_CASH} Cash Coins added to Cash Mode Wallet.`,
          });
          toast('success', `+${REWARD_CASH} Cash Coins!`, `Cash Wallet: ${j.offer_points ?? ''} Coins`);
          remountWidget();
        } else {
          setStatusMsg({ type: 'warn', text: j?.error || 'Could not credit task. Try again.' });
          toast('warn', 'Not Credited', j?.error || 'Please try again.');
          if (j?.limit_reached || j?.already) loadStatus();
        }
      } catch {
        setStatusMsg({ type: 'warn', text: 'Network error while crediting task.' });
      } finally {
        adsgramCreditingRef.current = false;
        setCrediting(false);
      }
    },
    [callHub, remountWidget, loadStatus]
  );

  // Live 1s countdown strictly for active Tads attempt
  useEffect(() => {
    if (!tadsTimer) return;
    const id = setInterval(() => {
      const a = tadsAttemptRef.current;
      if (!a.active || !a.startedAt) {
        setTadsTimer(null);
        return;
      }
      const elapsed = Math.floor((Date.now() - a.startedAt) / 1000);
      const rem = Math.max(0, MIN_STAY_SEC - elapsed);
      setTadsTimer({ slot: a.slot, remaining: rem, ready: rem === 0 });
    }, 1000);
    return () => clearInterval(id);
  }, [Boolean(tadsTimer)]);

  // Auto-claim Tads when returning after 30s
  useEffect(() => {
    const onReturn = () => {
      const a = tadsAttemptRef.current;
      if (!a.active || !a.startedAt || a.completing) return;
      const elapsed = Math.floor((Date.now() - a.startedAt) / 1000);
      if (elapsed >= MIN_STAY_SEC) {
        setTadsTimer({ slot: a.slot, remaining: 0, ready: true });
        completeTadsAttempt(a.slot);
      }
    };
    const handleVis = () => {
      if (document.visibilityState === 'visible') onReturn();
    };
    document.addEventListener('visibilitychange', handleVis);
    window.addEventListener('focus', onReturn);
    const tg = window.Telegram?.WebApp;
    tg?.onEvent?.('activated', onReturn);
    return () => {
      document.removeEventListener('visibilitychange', handleVis);
      window.removeEventListener('focus', onReturn);
      tg?.offEvent?.('activated', onReturn);
    };
  }, [completeTadsAttempt]);

  // TADS #13904 loader with SDK poll + 3.5s empty-box watchdog (never stays blank white!)
  useEffect(() => {
    if (allDone || loading || reloading || activeProvider !== 'tads' || tadsFailed) return;
    let cancelled = false;
    let watchdogTimer = null;
    let pollTimer = null;
    let attempts = 0;

    setTadsLoading(true);
    setDuplicateAdVisible(false);
    currentTadsMetaRef.current = { fp: '', label: '' };

    const el = document.getElementById('tads-container-13904');
    if (el) el.innerHTML = '';

    const failTads = () => {
      if (cancelled) return;
      setTadsLoading(false);
      setTadsFailed(true);
    };

    const inspectRenderedAd = () => {
      if (cancelled) return;
      const box = document.getElementById('tads-container-13904');
      if (box && box.childElementCount > 0 && box.offsetHeight >= 20) {
        setTadsLoading(false);
        const meta = extractTadsFingerprint(box, null);
        if (meta.fp) {
          currentTadsMetaRef.current = meta;
          if (doneFpSetRef.current.has(meta.fp)) setDuplicateAdVisible(true);
        }
      }
    };

    const runInit = () => {
      if (cancelled) return;
      if (!window.tads?.ads?.init) {
        attempts += 1;
        if (attempts >= 8) return failTads(); // ~2s poll max
        pollTimer = setTimeout(runInit, 250);
        return;
      }

      // 3.5s empty-box watchdog: if Tads renders nothing, auto-fail & switch to AdsGram
      watchdogTimer = setTimeout(() => {
        if (cancelled) return;
        const box = document.getElementById('tads-container-13904');
        if (!box || box.childElementCount === 0 || box.offsetHeight < 20) {
          failTads();
        } else {
          setTadsLoading(false);
        }
      }, 3500);

      window.tads.ads
        .init({
          placement: 13904,
          type: 'STATIC',
          onClickReward: (payload) => {
            const now = Date.now();
            if (now - lastTadsClickRef.current < 1500) return;
            lastTadsClickRef.current = now;
            const box = document.getElementById('tads-container-13904');
            const freshMeta = extractTadsFingerprint(box, payload);
            const meta = freshMeta.fp ? freshMeta : currentTadsMetaRef.current;
            startTadsAttemptRef.current?.(meta);
          },
          onAdsNotFound: () => failTads(),
        })
        .then((controller) => controller.loadAd().then(() => controller.showAd()))
        .then(() => {
          setTimeout(inspectRenderedAd, 300);
          setTimeout(inspectRenderedAd, 1200);
        })
        .catch(() => failTads());
    };

    pollTimer = setTimeout(runInit, 120);

    return () => {
      cancelled = true;
      if (pollTimer) clearTimeout(pollTimer);
      if (watchdogTimer) clearTimeout(watchdogTimer);
    };
  }, [allDone, loading, reloading, activeProvider, tadsFailed, currentSlot, retryKey]);

  // AdsGram <adsgram-task> listener — ONLY rewards on genuine AdsGram 'reward' event
  useEffect(() => {
    if (allDone || loading || reloading || activeProvider !== 'adsgram' || adsgramFailed) return;
    const el = taskRef.current;
    if (!el) return;

    const handleReward = () => {
      completeAdsgramReward(currentSlot);
    };
    const handleFail = () => {
      setAdsgramFailed(true);
    };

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
  }, [allDone, loading, reloading, activeProvider, adsgramFailed, currentSlot, retryKey, completeAdsgramReward]);

  const handleReload = () => {
    if (crediting || reloading) return;
    resetTadsAttempt();
    setDuplicateAdVisible(false);
    setStatusMsg(null);
    if (activeProvider === 'tads') setTadsFailed(false);
    else setAdsgramFailed(false);
    remountWidget();
  };

  const handleSwitch = () => {
    if (crediting || reloading) return;
    resetTadsAttempt();
    setDuplicateAdVisible(false);
    setStatusMsg(null);
    const next = activeProvider === 'tads' ? 'adsgram' : 'tads';
    setAdsgramFailed(false);
    setTadsFailed(false);
    setProviderMode(next);
    remountWidget();
  };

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
              Today: <b className="text-[#46A302] num">+{earnedToday}</b>
              {cashBal !== null && (
                <>
                  {' '}· Cash Wallet: <b className="text-[#1CB0F6] num">{cashBal} Coins</b>
                </>
              )}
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
            const active = !allDone && slot === currentSlot;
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

        {/* Provider-Accurate Rule Pill */}
        <div className="rounded-xl bg-[#FFFBF2] border border-[#FFE1A8] px-3 py-2 flex items-start gap-2">
          <Clock size={14} className="text-[#FF9600] shrink-0 mt-0.5" />
          <p className="text-[11px] font-bold text-[#6B4E16] leading-snug">
            {activeProvider === 'adsgram' ? (
              <>
                Tap <b>Open</b> on the task below, complete it, then return &amp; tap <b>Claim</b> for instant <b>+10 Cash Coins</b> in your Cash Mode Wallet.
              </>
            ) : (
              <>
                Open a <b>new Tads task</b>, stay <b>30 seconds</b>, then return to auto-credit <b>+10 Cash Coins</b> into your Cash Mode Wallet.
              </>
            )}
          </p>
        </div>

        {/* Active Timer ONLY for verified Tads clicks */}
        {tadsTimer && activeProvider === 'tads' && !allDone && (
          <div className="rounded-xl bg-[#EEF9E5] border-2 border-[#58CC02] p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[12px] font-black text-[#2B5E00]">
                {tadsTimer.ready
                  ? `Task #${tadsTimer.slot} Verified!`
                  : `Verifying Task #${tadsTimer.slot}… ${tadsTimer.remaining}s`}
              </p>
              <p className="text-[10.5px] font-bold text-[#4B6B2E]">
                {tadsTimer.ready
                  ? 'Tap Claim to add +10 Cash Coins to Cash Wallet'
                  : 'Keep the opened task open until 0s'}
              </p>
            </div>
            <button
              type="button"
              disabled={!tadsTimer.ready || crediting}
              onClick={() => completeTadsAttempt(tadsTimer.slot)}
              className="px-3 py-2 rounded-xl text-[11.5px] font-black shrink-0 transition"
              style={{
                background: tadsTimer.ready ? '#58CC02' : '#D1D5DB',
                color: tadsTimer.ready ? '#FFFFFF' : '#4B5563',
              }}
            >
              {crediting ? 'Adding…' : tadsTimer.ready ? 'Claim +10' : `${tadsTimer.remaining}s`}
            </button>
          </div>
        )}

        {/* Tads Duplicate Pre-Warning */}
        {duplicateAdVisible && activeProvider === 'tads' && !allDone && (
          <div className="rounded-xl bg-[#FFF5E6] border border-[#FFD08A] px-3 py-2 flex items-center justify-between gap-2">
            <p className="text-[11px] font-extrabold text-[#9A5500] flex items-center gap-1.5">
              <ShieldAlert size={14} className="shrink-0" /> Already completed before — load a fresh task.
            </p>
            <button
              type="button"
              onClick={handleReload}
              className="px-2.5 py-1 rounded-lg bg-[#FF9600] text-white text-[10.5px] font-black shrink-0"
            >
              Next Ad
            </button>
          </div>
        )}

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
              +100 Cash Coins credited to your Cash Mode Wallet today. Come back after 12:00 AM IST!
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#FAFAFA] border-2 border-[#EAEAEA] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-black uppercase tracking-wide text-[#555555] whitespace-nowrap">
                Task #{currentSlot}/{DAILY_LIMIT} · {activeProvider === 'tads' ? 'Tads' : 'AdsGram'}
              </span>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={crediting || reloading}
                  onClick={handleReload}
                  className="text-[10.5px] font-black text-[#666666] inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <RefreshCw size={11} className={reloading ? 'animate-spin' : ''} /> Reload
                </button>
                <button
                  type="button"
                  disabled={crediting || reloading}
                  onClick={handleSwitch}
                  className="text-[10.5px] font-black text-[#1CB0F6] whitespace-nowrap"
                >
                  {activeProvider === 'tads' ? 'Use AdsGram' : 'Use Tads'}
                </button>
              </div>
            </div>

            {reloading ? (
              <div className="py-5 flex items-center justify-center gap-2 text-[12px] font-bold text-[#777777]">
                <Loader2 size={15} className="animate-spin text-[#58CC02]" /> Loading fresh task…
              </div>
            ) : activeProvider === 'tads' ? (
              tadsFailed ? (
                <div className="py-4 text-center space-y-2">
                  <p className="text-[12px] font-bold text-[#666666]">
                    No Tads task available for your region right now.
                  </p>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleReload}
                      className="btn-soft !py-1.5 !px-3 !text-[11.5px]"
                    >
                      Retry Tads
                    </button>
                    <button
                      type="button"
                      onClick={handleSwitch}
                      className="btn-primary !py-1.5 !px-3 !text-[11.5px]"
                    >
                      Switch to AdsGram
                    </button>
                  </div>
                </div>
              ) : (
                <div className="min-h-[72px] relative">
                  {tadsLoading && (
                    <div className="py-4 flex items-center justify-center gap-2 text-[11.5px] font-bold text-[#888888]">
                      <Loader2 size={14} className="animate-spin text-[#58CC02]" /> Loading Tads ad…
                    </div>
                  )}
                  <div id="tads-container-13904" />
                </div>
              )
            ) : adsgramFailed ? (
              <div className="py-4 text-center space-y-2">
                <p className="text-[12px] font-bold text-[#666666]">
                  No AdsGram tasks available right now. Check back later or try Tads.
                </p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={handleReload}
                    className="btn-soft !py-1.5 !px-3 !text-[11.5px]"
                  >
                    Retry AdsGram
                  </button>
                  <button
                    type="button"
                    onClick={handleSwitch}
                    className="btn-primary !py-1.5 !px-3 !text-[11.5px]"
                  >
                    Try Tads
                  </button>
                </div>
              </div>
            ) : (
              <div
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
                  data-block-id={ADSGRAM_TASK_BLOCK_ID}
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
