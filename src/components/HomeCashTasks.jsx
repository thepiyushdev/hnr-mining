import { useEffect, useState, useRef, useCallback } from 'react';
import { Check, Clock, AlertTriangle, RefreshCw, Sparkles, Zap, ArrowRight, CheckCircle2, ShieldAlert } from 'lucide-react';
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

function extractAdsgramFingerprint(el, detail) {
  const parts = [];
  let label = '';

  if (detail && typeof detail === 'object') {
    for (const k of ['id', 'taskId', 'task_id', 'campaignId', 'campaign_id', 'bannerId', 'url', 'title']) {
      if (detail[k]) {
        const v = String(detail[k]).trim();
        parts.push(`${k}:${v.toLowerCase()}`);
        if (!label) label = v.slice(0, 80);
      }
    }
  }

  const root = el?.shadowRoot || el;
  if (root) {
    try {
      const img = root.querySelector?.('img');
      if (img?.src) parts.push(`img:${cleanUrlKey(img.src)}`);
      const txt = (root.textContent || '')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase()
        .replace(/\b(\+10|cash|coins|open|claim|done)\b/g, '')
        .replace(/[^a-z0-9\u0900-\u097f]+/g, ' ')
        .trim();
      if (txt.length >= 4) {
        parts.push(`txt:${txt.slice(0, 120)}`);
        if (!label) label = txt.slice(0, 80);
      }
    } catch {}
  }

  if (!parts.length) return { fp: '', label: '' };
  return { fp: `ag:${fastHash(parts.join('|'))}`, label };
}

export default function HomeCashTasks({ onGoCash }) {
  const [completedSlots, setCompletedSlots] = useState([]);
  const [doneFingerprints, setDoneFingerprints] = useState([]);
  const [cashBal, setCashBal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [providerMode, setProviderMode] = useState('tads');
  const [adsgramFailed, setAdsgramFailed] = useState(false);
  const [tadsFailed, setTadsFailed] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [statusMsg, setStatusMsg] = useState(null);
  const [duplicateAdVisible, setDuplicateAdVisible] = useState(false);
  const [crediting, setCrediting] = useState(false);
  const [activeTimer, setActiveTimer] = useState(null); // { slot, provider, remaining, ready }

  const taskRef = useRef(null);
  const currentTadsMetaRef = useRef({ fp: '', label: '' });
  const doneFpSetRef = useRef(new Set());
  const lastTadsClickRef = useRef(0);

  const attemptRef = useRef({
    active: false,
    slot: 0,
    provider: 'tads',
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

  const resetAttempt = useCallback(() => {
    attemptRef.current = {
      active: false,
      slot: 0,
      provider: activeProvider,
      fp: '',
      label: '',
      startedAt: 0,
      startPromise: null,
      completing: false,
    };
    setActiveTimer(null);
  }, [activeProvider]);

  const startAttempt = useCallback(
    async (provider, meta = { fp: '', label: '' }) => {
      if (!currentSlot || completedSlots.length >= DAILY_LIMIT) return;

      const fp = meta?.fp || '';
      const label = meta?.label || '';

      if (fp && doneFpSetRef.current.has(fp)) {
        resetAttempt();
        setDuplicateAdVisible(true);
        const msg = 'You already completed this task before! Tap Reload or Switch Task for a new one.';
        setStatusMsg({ type: 'warn', text: msg });
        toast('warn', 'Already Done Before', 'Load a different task for +10 Cash Coins.');
        return;
      }

      const a = attemptRef.current;
      if (a.active && a.slot === currentSlot && a.provider === provider) {
        if (fp && !a.fp) a.fp = fp;
        if (label && !a.label) a.label = label;
        return;
      }

      const now = Date.now();
      const startPromise = callHub({
        action: 'home_task_start',
        slot: currentSlot,
        provider,
        fingerprint: fp,
        task_label: label,
      }).catch(() => null);

      attemptRef.current = {
        active: true,
        slot: currentSlot,
        provider,
        fp,
        label,
        startedAt: now,
        startPromise,
        completing: false,
      };

      setActiveTimer({ slot: currentSlot, provider, remaining: MIN_STAY_SEC, ready: false });
      setStatusMsg({
        type: 'info',
        text: `Task #${currentSlot} started! Stay on the task for 30 seconds, then return or tap Claim.`,
      });

      const res = await startPromise;
      if (res && !res.ok) {
        resetAttempt();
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
    [currentSlot, completedSlots.length, callHub, resetAttempt, loadStatus]
  );

  const startAttemptRef = useRef(startAttempt);
  useEffect(() => {
    startAttemptRef.current = startAttempt;
  }, [startAttempt]);

  const completeAttempt = useCallback(
    async (slot, overrideMeta = null) => {
      const a = attemptRef.current;
      if (a.completing) return;
      a.completing = true;
      setCrediting(true);

      try {
        if (a.startPromise) await a.startPromise;
      } catch {}

      const elapsedSec = a.startedAt ? Math.floor((Date.now() - a.startedAt) / 1000) : MIN_STAY_SEC;
      const fp = overrideMeta?.fp || a.fp || '';
      const label = overrideMeta?.label || a.label || '';

      try {
        const j = await callHub({
          action: 'home_task_complete',
          slot,
          away_seconds: Math.max(elapsedSec, MIN_STAY_SEC),
          fingerprint: fp,
          task_label: label,
        });

        if (j?.ok) {
          setCompletedSlots((prev) => (prev.includes(slot) ? prev : [...prev, slot].sort((x, y) => x - y)));
          if (typeof j.offer_points === 'number') setCashBal(j.offer_points);
          if (fp) setDoneFingerprints((prev) => (prev.includes(fp) ? prev : [fp, ...prev]));
          setDuplicateAdVisible(false);
          setStatusMsg({
            type: 'ok',
            text: `Task #${slot} verified! +${REWARD_CASH} Cash Coins added to Cash Mode Wallet.`,
          });
          toast('success', `+${REWARD_CASH} Cash Coins!`, `Cash Wallet: ${j.offer_points ?? ''} Coins`);
          resetAttempt();
          setAdsgramFailed(false);
          setTadsFailed(false);
          setRetryKey((k) => k + 1);
        } else if (j?.too_early) {
          const rem = Number(j.remaining || Math.max(1, MIN_STAY_SEC - elapsedSec));
          a.completing = false;
          setActiveTimer({ slot, provider: a.provider, remaining: rem, ready: false });
          setStatusMsg({
            type: 'info',
            text: j.error || `Wait ${rem}s more, then tap Claim +10 Cash Coins!`,
          });
        } else {
          setStatusMsg({
            type: 'warn',
            text: j?.error || 'Task not verified. Load a new task and stay 30+ seconds.',
          });
          if (j?.duplicate && fp) {
            setDoneFingerprints((prev) => (prev.includes(fp) ? prev : [fp, ...prev]));
            setDuplicateAdVisible(true);
          }
          toast('warn', j?.duplicate ? 'Already Done Before' : 'Not Credited', j?.error || 'Try a new task.');
          resetAttempt();
          setRetryKey((k) => k + 1);
        }
      } catch {
        a.completing = false;
        setStatusMsg({ type: 'warn', text: 'Network error — tap Claim again to receive your +10 Cash Coins.' });
      } finally {
        setCrediting(false);
      }
    },
    [callHub, resetAttempt]
  );

  // Live 1s countdown while a task attempt is active (works on both Android & iOS without aborting on flickers)
  useEffect(() => {
    if (!activeTimer) return;
    const id = setInterval(() => {
      const a = attemptRef.current;
      if (!a.active || !a.startedAt) {
        setActiveTimer(null);
        return;
      }
      const elapsed = Math.floor((Date.now() - a.startedAt) / 1000);
      const rem = Math.max(0, MIN_STAY_SEC - elapsed);
      setActiveTimer({ slot: a.slot, provider: a.provider, remaining: rem, ready: rem === 0 });
    }, 1000);
    return () => clearInterval(id);
  }, [Boolean(activeTimer)]);

  // Auto-claim when returning to app AFTER 30s (never aborts early!)
  useEffect(() => {
    const onReturn = () => {
      const a = attemptRef.current;
      if (!a.active || !a.startedAt || a.completing) return;
      const elapsed = Math.floor((Date.now() - a.startedAt) / 1000);
      if (elapsed >= MIN_STAY_SEC) {
        setActiveTimer({ slot: a.slot, provider: a.provider, remaining: 0, ready: true });
        if (a.provider === 'tads') {
          completeAttempt(a.slot);
        }
      } else {
        const rem = Math.max(1, MIN_STAY_SEC - elapsed);
        setActiveTimer({ slot: a.slot, provider: a.provider, remaining: rem, ready: false });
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
  }, [completeAttempt]);

  // TADS #13904 loader
  useEffect(() => {
    if (allDone || loading || activeProvider !== 'tads' || tadsFailed) return;
    let cancelled = false;
    setDuplicateAdVisible(false);
    currentTadsMetaRef.current = { fp: '', label: '' };

    const el = document.getElementById('tads-container-13904');
    if (el) el.innerHTML = '';

    const inspectRenderedAd = () => {
      if (cancelled) return;
      const box = document.getElementById('tads-container-13904');
      const meta = extractTadsFingerprint(box, null);
      if (meta.fp) {
        currentTadsMetaRef.current = meta;
        if (doneFpSetRef.current.has(meta.fp)) {
          setDuplicateAdVisible(true);
        }
      }
    };

    const loadTads = () => {
      if (cancelled) return;
      if (!window.tads?.ads?.init) {
        setTadsFailed(true);
        return;
      }
      window.tads.ads
        .init({
          placement: 13904,
          type: 'STATIC',
          onClickReward: (payload) => {
            const now = Date.now();
            if (now - lastTadsClickRef.current < 1000) return;
            lastTadsClickRef.current = now;
            const box = document.getElementById('tads-container-13904');
            const freshMeta = extractTadsFingerprint(box, payload);
            const meta = freshMeta.fp ? freshMeta : currentTadsMetaRef.current;
            startAttemptRef.current?.('tads', meta);
          },
          onAdsNotFound: () => {
            if (!cancelled) setTadsFailed(true);
          },
        })
        .then((controller) => controller.loadAd().then(() => controller.showAd()))
        .then(() => {
          setTimeout(inspectRenderedAd, 350);
          setTimeout(inspectRenderedAd, 1200);
        })
        .catch(() => {
          if (!cancelled) setTadsFailed(true);
        });
    };

    const timer = setTimeout(loadTads, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [allDone, loading, activeProvider, tadsFailed, currentSlot, retryKey]);

  // AdsGram <adsgram-task> listener
  useEffect(() => {
    if (allDone || loading || activeProvider !== 'adsgram' || adsgramFailed) return;
    const el = taskRef.current;
    if (!el) return;

    const handleReward = (e) => {
      const a = attemptRef.current;
      const meta = extractAdsgramFingerprint(el, e?.detail);
      if (!a.active) {
        startAttemptRef.current?.('adsgram', meta);
        return;
      }
      completeAttempt(a.slot || currentSlot, meta);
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
  }, [allDone, loading, activeProvider, adsgramFailed, currentSlot, retryKey, completeAttempt]);

  const handleTadsInteract = () => {
    const box = document.getElementById('tads-container-13904');
    if (!box || box.childElementCount === 0) return;
    const now = Date.now();
    if (now - lastTadsClickRef.current < 1000) return;
    lastTadsClickRef.current = now;
    const freshMeta = extractTadsFingerprint(box, null);
    const meta = freshMeta.fp ? freshMeta : currentTadsMetaRef.current;
    startAttempt('tads', meta);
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

        {/* Rule Pill */}
        <div className="rounded-xl bg-[#FFFBF2] border border-[#FFE1A8] px-3 py-2 flex items-start gap-2">
          <Clock size={14} className="text-[#FF9600] shrink-0 mt-0.5" />
          <p className="text-[11px] font-bold text-[#6B4E16] leading-snug">
            Tap a <b>new task</b>, join &amp; stay <b>30 seconds</b>, then return or tap <b>Claim +10 Cash Coins</b>. Goes straight to Cash Mode Wallet!
          </p>
        </div>

        {/* Active Timer + Guaranteed Claim Button */}
        {activeTimer && !allDone && (
          <div className="rounded-xl bg-[#EEF9E5] border-2 border-[#58CC02] p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[12px] font-black text-[#2B5E00]">
                {activeTimer.ready
                  ? `Task #${activeTimer.slot} Ready!`
                  : `Verifying Task #${activeTimer.slot}… ${activeTimer.remaining}s`}
              </p>
              <p className="text-[10.5px] font-bold text-[#4B6B2E]">
                {activeTimer.ready
                  ? 'Tap Claim to add +10 Cash Coins to Cash Wallet'
                  : 'Keep the opened task/channel open until 0s'}
              </p>
            </div>
            <button
              type="button"
              disabled={!activeTimer.ready || crediting}
              onClick={() => completeAttempt(activeTimer.slot)}
              className="px-3 py-2 rounded-xl text-[11.5px] font-black shrink-0 transition"
              style={{
                background: activeTimer.ready ? '#58CC02' : '#D1D5DB',
                color: activeTimer.ready ? '#FFFFFF' : '#4B5563',
              }}
            >
              {crediting ? 'Adding…' : activeTimer.ready ? 'Claim +10' : `${activeTimer.remaining}s`}
            </button>
          </div>
        )}

        {/* Duplicate Pre-Warning */}
        {duplicateAdVisible && !allDone && (
          <div className="rounded-xl bg-[#FFF5E6] border border-[#FFD08A] px-3 py-2 flex items-center justify-between gap-2">
            <p className="text-[11px] font-extrabold text-[#9A5500] flex items-center gap-1.5">
              <ShieldAlert size={14} className="shrink-0" /> Already completed before — load a fresh task.
            </p>
            <button
              type="button"
              onClick={() => {
                setDuplicateAdVisible(false);
                setRetryKey((k) => k + 1);
              }}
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
              <span className="text-[11px] font-black uppercase tracking-wider text-[#555555]">
                Task #{currentSlot} of {DAILY_LIMIT} · {activeProvider === 'tads' ? 'Tads' : 'AdsGram'}
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={crediting}
                  onClick={() => {
                    resetAttempt();
                    setDuplicateAdVisible(false);
                    setRetryKey((k) => k + 1);
                  }}
                  className="text-[10.5px] font-black text-[#666666] inline-flex items-center gap-1"
                >
                  <RefreshCw size={11} /> Reload
                </button>
                <button
                  type="button"
                  disabled={crediting}
                  onClick={() => {
                    resetAttempt();
                    setDuplicateAdVisible(false);
                    const next = activeProvider === 'tads' ? 'adsgram' : 'tads';
                    setAdsgramFailed(false);
                    setTadsFailed(false);
                    setProviderMode(next);
                    setRetryKey((k) => k + 1);
                  }}
                  className="text-[10.5px] font-black text-[#1CB0F6]"
                >
                  Switch to {activeProvider === 'tads' ? 'AdsGram' : 'Tads'}
                </button>
              </div>
            </div>

            {activeProvider === 'tads' ? (
              tadsFailed ? (
                <div className="py-4 text-center space-y-2">
                  <p className="text-[12px] font-bold text-[#666666]">
                    No Tads task available right now.
                  </p>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setTadsFailed(false);
                        setRetryKey((k) => k + 1);
                      }}
                      className="btn-soft !py-1.5 !px-3 !text-[11.5px]"
                    >
                      Retry Tads
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAdsgramFailed(false);
                        setProviderMode('adsgram');
                        setRetryKey((k) => k + 1);
                      }}
                      className="btn-primary !py-1.5 !px-3 !text-[11.5px]"
                    >
                      Try AdsGram
                    </button>
                  </div>
                </div>
              ) : (
                <div className="min-h-[72px]" onPointerDown={handleTadsInteract} onClick={handleTadsInteract}>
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
                    setTadsFailed(false);
                    setAdsgramFailed(false);
                    setProviderMode('tads');
                    setRetryKey((k) => k + 1);
                  }}
                  className="btn-primary !py-1.5 !px-3 !text-[11.5px]"
                >
                  Switch to Tads Task
                </button>
              </div>
            ) : (
              <div
                onPointerDown={() => {
                  const meta = extractAdsgramFingerprint(taskRef.current, null);
                  startAttempt('adsgram', meta);
                }}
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
