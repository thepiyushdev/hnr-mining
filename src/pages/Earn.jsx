import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Sparkles, ClipboardList, Wallet, ArrowRight, Check, ExternalLink, RefreshCw,
  ShieldCheck, Coins, Flame, Zap, TrendingUp, Lock, Gem, Upload, ArrowLeft,
  Calculator, Smartphone, Gift, CheckCircle2, X, Clock, Crown, Trophy
} from 'lucide-react';
import { openLink } from '../lib/tg';
import { f, toast } from '../components/ui.jsx';
import CampaignView from '../components/CampaignView.jsx';

const MYLEAD_OFFERWALL_URL = 'https://reward-me.eu/691df650-efa9-11f1-9313-129a1c289511';
const ADSGRAM_BLOCK_ID = '64105';
const ADSGRAM_TASK_BLOCK_ID = 'task-64355';
const TOTAL_MEGA_TASKS = 3;
const TASK_WAIT_SECONDS = 120;
const MONETAG_ZONE = '12387901';
const RATE = 2000; // 2,000 Cash HNR = $1 USDT = ₹100 INR
const MEGA_REWARD_HNR = 60; // $0.03 / ₹3

function buildTrackingUrl(rawUrl, tgId) {
  const u = String(rawUrl || '').trim();
  if (!u) return '';
  const id = tgId ? String(tgId) : '';
  if (u.includes('{tg_id}')) return u.replaceAll('{tg_id}', encodeURIComponent(id));
  if (!id) return u;
  const sep = u.includes('?') ? '&' : '?';
  return `${u}${sep}ml_sub1=${encodeURIComponent(id)}`;
}

function fmtTimer(sec) {
  const s = Math.max(0, Number(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function makeMathQ() {
  const ops = ['+', '+', '-'];
  const op = ops[Math.floor(Math.random() * ops.length)];
  let a = Math.floor(Math.random() * 40) + 5;
  let b = Math.floor(Math.random() * 35) + 4;
  if (op === '-' && b > a) [a, b] = [b, a];
  const ans = op === '+' ? a + b : a - b;
  const set = new Set([ans]);
  while (set.size < 4) {
    const delta = (Math.floor(Math.random() * 11) + 1) * (Math.random() > 0.5 ? 1 : -1);
    const cand = Math.max(1, ans + delta);
    if (cand !== ans) set.add(cand);
  }
  const options = [...set].sort(() => Math.random() - 0.5);
  return { text: `${a} ${op} ${b} = ?`, ans, options };
}

function randomTarget() {
  return Math.floor(Math.random() * 7) + 9; // 9 to 15
}

function playAdsgramOrMonetag() {
  return new Promise((resolve) => {
    if (window.Adsgram && typeof window.Adsgram.init === 'function') {
      try {
        const ctrl = window.Adsgram.init({ blockId: ADSGRAM_BLOCK_ID });
        ctrl.show().then(() => resolve(true)).catch(() => {
          const m = window[`show_${MONETAG_ZONE}`];
          if (typeof m === 'function') Promise.resolve(m()).finally(() => resolve(true));
          else setTimeout(() => resolve(true), 1500);
        });
        return;
      } catch {}
    }
    const m = window[`show_${MONETAG_ZONE}`];
    if (typeof m === 'function') Promise.resolve(m()).finally(() => resolve(true));
    else setTimeout(() => resolve(true), 1500);
  });
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const maxW = 560;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.58));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function AdsgramTaskQueue({ doneCount, onStepDone, onFallbackOpen, busy }) {
  const taskRef = useRef(null);
  const stepDoneRef = useRef(onStepDone);
  stepDoneRef.current = onStepDone;
  const lastRewardAt = useRef(0);
  const [adsgramFailed, setAdsgramFailed] = useState(false);
  const [tadsFailed, setTadsFailed] = useState(false);
  const [forceTads, setForceTads] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  const allDone = doneCount >= TOTAL_MEGA_TASKS;
  // Task #1 = AdsGram (unless failed/switched), Task #2 & #3 = TADS #13904
  const useTads = !allDone && (doneCount >= 1 || adsgramFailed || forceTads);

  // AdsGram listener (Task #1)
  useEffect(() => {
    if (allDone || useTads) return;
    const el = taskRef.current;
    if (!el) return;

    const handleReward = () => {
      const now = Date.now();
      if (now - lastRewardAt.current < 1500) return;
      lastRewardAt.current = now;
      stepDoneRef.current?.();
    };
    const handleFail = () => setAdsgramFailed(true);

    el.addEventListener('reward', handleReward);
    el.addEventListener('onBannerNotFound', handleFail);
    el.addEventListener('onError', handleFail);

    return () => {
      el.removeEventListener('reward', handleReward);
      el.removeEventListener('onBannerNotFound', handleFail);
      el.removeEventListener('onError', handleFail);
    };
  }, [allDone, useTads, retryKey]);

  // TADS #13904 loader (Task #2, #3, or AdsGram fallback)
  useEffect(() => {
    if (allDone || !useTads || tadsFailed) return;
    let cancelled = false;
    const el = document.getElementById('tads-container-13904');
    if (el) el.innerHTML = '';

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
          onClickReward: () => {
            const now = Date.now();
            if (now - lastRewardAt.current < 1500) return;
            lastRewardAt.current = now;
            stepDoneRef.current?.();
          },
          onAdsNotFound: () => {
            if (!cancelled) setTadsFailed(true);
          },
        })
        .then((controller) => controller.loadAd().then(() => controller.showAd()))
        .catch(() => {
          if (!cancelled) setTadsFailed(true);
        });
    };

    const timer = setTimeout(loadTads, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [allDone, useTads, tadsFailed, doneCount, retryKey]);

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-3 gap-1.5">
        {[0, 1, 2].map((i) => {
          const isDone = i < doneCount;
          const isCurrent = i === doneCount && !allDone;
          return (
            <div
              key={i}
              className={`rounded-xl px-2 py-2 border text-center transition ${
                isDone
                  ? 'bg-emerald-500/20 border-lime-400/60 text-lime-300'
                  : isCurrent
                  ? 'bg-[#07150E] border-emerald-400 text-white shadow-[0_0_12px_rgba(52,211,153,0.25)]'
                  : 'bg-black/45 border-emerald-500/20 text-emerald-500/50'
              }`}
            >
              <p className="text-[10px] font-black uppercase">Task #{i + 1}</p>
              <p className="text-[9px] font-bold mt-0.5">
                {isDone ? 'Done ✓' : isCurrent ? 'Active' : 'Waiting'}
              </p>
            </div>
          );
        })}
      </div>

      {allDone ? (
        <div className="rounded-xl px-3.5 py-3.5 bg-emerald-500/15 border border-lime-400/60 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 size={20} className="text-lime-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-black text-lime-300">All 3 Tasks Completed!</p>
              <p className="text-[10px] text-emerald-200/80">Upload all 3 join screenshots below to claim +60 Coins</p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-lime-400 text-[#050A07] text-[10px] font-black uppercase shrink-0">
            3/3 ✓
          </span>
        </div>
      ) : useTads ? (
        tadsFailed ? (
          <button
            disabled={busy}
            onClick={onFallbackOpen}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-lime-400 text-[#050A07] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 active:scale-95"
          >
            <Zap size={14} /> {busy ? 'Opening Task…' : `Open Sponsor Task #${doneCount + 1} of 3`}
          </button>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1 text-[10px] font-bold text-emerald-300/80">
              <span>Now Completing: Task #{doneCount + 1} of 3</span>
              <button
                type="button"
                onClick={() => { setTadsFailed(false); setRetryKey((k) => k + 1); }}
                className="text-lime-300 inline-flex items-center gap-1"
              >
                <RefreshCw size={10} /> Reload
              </button>
            </div>
            <div className="rounded-xl p-3 bg-[#07150E] border border-emerald-400/50 text-emerald-50 min-h-[72px]">
              <div id="tads-container-13904" />
            </div>
          </div>
        )
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1 text-[10px] font-bold text-emerald-300/80">
            <span>Now Completing: Task #{doneCount + 1} of 3</span>
            <button
              type="button"
              onClick={() => setForceTads(true)}
              className="text-amber-300 underline"
            >
              Same task? Switch
            </button>
          </div>
          <div
            className="rounded-xl p-3 bg-[#07150E] border border-emerald-400/50 text-emerald-50"
            style={{
              '--adsgram-task-font-size': '13px',
              '--adsgram-task-icon-size': '40px',
              '--adsgram-task-icon-title-gap': '10px',
              '--adsgram-task-icon-border-radius': '10px',
              '--adsgram-task-button-width': '82px',
            }}
          >
            <adsgram-task key={retryKey} ref={taskRef} data-block-id={ADSGRAM_TASK_BLOCK_ID} class="block w-full text-white">
              <span slot="reward" className="text-[11px] font-black text-lime-300">Sponsor Task</span>
              <span
                slot="button"
                className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-lime-400 text-[#050A07] text-xs font-black uppercase"
              >
                Start
              </span>
              <span
                slot="claim"
                className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg bg-lime-400 text-[#050A07] text-xs font-black uppercase"
              >
                Claim
              </span>
              <span
                slot="done"
                className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg bg-emerald-950 border border-emerald-500/40 text-emerald-300 text-xs font-black uppercase"
              >
                Done ✓
              </span>
            </adsgram-task>
          </div>
        </div>
      )}
    </div>
  );
}

function SwipeWithdraw({ disabled, busy, label, sub, onConfirm }) {
  const trackRef = useRef(null);
  const thumbRef = useRef(null);
  const fillRef = useRef(null);
  const textRef = useRef(null);
  const drag = useRef({ active: false, startX: 0, maxX: 1, curX: 0 });
  const [done, setDone] = useState(false);

  const applyX = (x, animate = false) => {
    const t = thumbRef.current, fl = fillRef.current, tx = textRef.current;
    const max = drag.current.maxX || 1;
    const pct = Math.max(0, Math.min(1, x / max));
    if (t) {
      t.style.transition = animate ? 'transform 220ms cubic-bezier(.22,1,.36,1)' : 'none';
      t.style.transform = `translate3d(${x}px, 0, 0)`;
    }
    if (fl) {
      fl.style.transition = animate ? 'width 220ms cubic-bezier(.22,1,.36,1)' : 'none';
      fl.style.width = `${56 + x}px`;
    }
    if (tx) tx.style.opacity = String(Math.max(0, 1 - pct * 1.4));
  };

  useEffect(() => {
    if (!busy && done) {
      const id = setTimeout(() => { setDone(false); drag.current.curX = 0; applyX(0, true); }, 600);
      return () => clearTimeout(id);
    }
  }, [busy, done]);

  const onDown = (e) => {
    if (disabled || busy || done) return;
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return;
    drag.current = { active: true, startX: e.clientX, maxX: Math.max(1, rect.width - 64), curX: 0 };
    trackRef.current.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (!drag.current.active) return;
    const dx = Math.max(0, Math.min(drag.current.maxX, e.clientX - drag.current.startX));
    drag.current.curX = dx;
    applyX(dx, false);
  };
  const onUp = () => {
    if (!drag.current.active) return;
    drag.current.active = false;
    if (drag.current.curX / drag.current.maxX >= 0.82) {
      applyX(drag.current.maxX, true);
      setDone(true);
      onConfirm?.();
    } else {
      drag.current.curX = 0;
      applyX(0, true);
    }
  };

  return (
    <div className="space-y-1.5">
      <div
        ref={trackRef} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        style={{ touchAction: 'none' }}
        className={`relative h-[58px] rounded-2xl p-1 select-none overflow-hidden border transition ${
          disabled
            ? 'bg-[#0B140F] border-emerald-950 opacity-60 cursor-not-allowed'
            : 'bg-[#07150E] border-emerald-400/60 shadow-[0_0_24px_rgba(16,185,129,0.28)] cursor-grab'
        }`}
      >
        <div ref={fillRef} style={{ width: 56 }} className="pointer-events-none absolute inset-y-1 left-1 rounded-xl bg-gradient-to-r from-emerald-500 to-lime-400 opacity-90" />
        <div ref={textRef} className="pointer-events-none absolute inset-0 flex items-center justify-center pl-12 pr-4">
          <span className={`text-xs font-extrabold tracking-wide ${disabled ? 'text-emerald-700' : 'text-emerald-50'}`}>
            {busy ? 'Submitting…' : label}
          </span>
        </div>
        <div ref={thumbRef} style={{ transform: 'translate3d(0,0,0)' }} className={`relative z-10 w-[50px] h-[46px] rounded-xl grid place-items-center shadow-lg ${disabled ? 'bg-emerald-950 text-emerald-700' : 'bg-[#050A07] text-emerald-400 border border-emerald-400/60'}`}>
          {busy || done ? <Check size={19} strokeWidth={3} /> : disabled ? <Lock size={16} /> : <ArrowRight size={19} strokeWidth={2.75} />}
        </div>
      </div>
      {sub && <p className="text-[10px] text-center text-emerald-300/60">{sub}</p>}
    </div>
  );
}

export default function Earn({ onExit }) {
  const [sub, setSub] = useState('super');
  const [state, setState] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  // Super Offer state (ad-free offerwall tasks)
  const [expandedOffer, setExpandedOffer] = useState(null);
  const [superProofs, setSuperProofs] = useState({});
  const [submittingSuperId, setSubmittingSuperId] = useState(null);

  // Mega Offer state
  const [target, setTarget] = useState(() => Number(localStorage.getItem('hnr_mega_target')) || randomTarget());
  const [gems, setGems] = useState(() => Number(localStorage.getItem('hnr_mega_gems')) || 0);
  const [quiz, setQuiz] = useState(() => makeMathQ());
  const [answered, setAnswered] = useState(false);
  const [wrongOpt, setWrongOpt] = useState(null);
  const [adBusy, setAdBusy] = useState(false);
  const [doneTaskCount, setDoneTaskCount] = useState(() => {
    const n = Number(localStorage.getItem('hnr_mega_tasks_count') || 0);
    return Number.isFinite(n) ? Math.max(0, Math.min(TOTAL_MEGA_TASKS, n)) : 0;
  });
  const [proofImgs, setProofImgs] = useState([]);
  const [submittingProof, setSubmittingProof] = useState(false);

  // Withdraw state
  const [method, setMethod] = useState('upi');
  const [hnrInput, setHnrInput] = useState('1000');
  const [dest, setDest] = useState('');
  const [submittingW, setSubmittingW] = useState(false);

  const initData = window.Telegram?.WebApp?.initData || '';
  const fallbackTgId = window.Telegram?.WebApp?.initDataUnsafe?.user?.id;

  useEffect(() => {
    localStorage.setItem('hnr_mega_target', String(target));
    localStorage.setItem('hnr_mega_gems', String(gems));
  }, [target, gems]);

  useEffect(() => {
    localStorage.setItem('hnr_mega_tasks_count', String(doneTaskCount));
  }, [doneTaskCount]);

  useEffect(() => {
    setHnrInput(method === 'bep20' ? '2000' : '1000');
    setDest(localStorage.getItem(`hnr_dest_${method}`) || '');
  }, [method]);

  const load = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    try {
      const r = await fetch('/api/offer-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'get_state', initData }),
      });
      const data = await r.json();
      if (data?.ok) setState(data);
    } catch {}
    finally { setRefreshing(false); }
  }, [initData]);

  useEffect(() => { load(); }, [load]);

  const tgId = state?.tg_id || fallbackTgId;
  const offerBal = Number(state?.offer_points || 0);
  const usdtVal = (offerBal / RATE).toFixed(2);
  const inrVal = Math.floor((offerBal / RATE) * 100);
  const taskUnlocked = gems >= target;
  const uploadedCount = proofImgs.length;
  const allProofsReady = uploadedCount === 3;

  const superOffers = state?.super_offers || [];
  const superSubs = state?.super_submissions || [];
  const latestSubByOffer = {};
  for (const s of superSubs) {
    if (!latestSubByOffer[s.offer_id]) latestSubByOffer[s.offer_id] = s;
  }

  // Super Offer handlers
  const onSuperFilePick = async (offerId, e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImage(file);
      setSuperProofs((prev) => ({ ...prev, [offerId]: dataUrl }));
    } catch (err) {
      toast('error', 'Image Error', err.message);
    }
  };

  const submitSuperProof = async (offer) => {
    const screenshot = superProofs[offer.id];
    if (!screenshot || submittingSuperId) return;
    setSubmittingSuperId(offer.id);
    try {
      const r = await fetch('/api/offer-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'submit_super', initData, offer_id: offer.id, screenshot }),
      });
      const data = await r.json();
      if (!r.ok || !data?.ok) {
        toast('error', 'Submit Failed', data?.error || 'Try again');
      } else {
        toast('success', 'Proof Submitted!', `+${f(offer.reward_hnr)} Coins will credit once partner verifies your lead`);
        setSuperProofs((prev) => {
          const next = { ...prev };
          delete next[offer.id];
          return next;
        });
        setExpandedOffer(null);
        load(true);
      }
    } catch (err) {
      toast('error', 'Network Error', err.message);
    } finally {
      setSubmittingSuperId(null);
    }
  };

  // Mega Quiz handlers
  const pickOption = (opt) => {
    if (answered || adBusy) return;
    if (opt === quiz.ans) {
      setAnswered(true);
      setWrongOpt(null);
    } else {
      setWrongOpt(opt);
      toast('warn', 'Wrong Answer', 'Try the correct option!');
    }
  };

  const claimGem = async () => {
    if (adBusy) return;
    setAdBusy(true);
    await playAdsgramOrMonetag();
    setAdBusy(false);
    const next = gems + 1;
    setGems(next);
    setAnswered(false);
    setWrongOpt(null);
    setQuiz(makeMathQ());
    toast('success', '+1 Gem Claimed!', next >= target ? '3 Mega Tasks Unlocked!' : `${next}/${target} Gems collected`);
  };

  const completeOneTask = useCallback(() => {
    setDoneTaskCount((prev) => {
      const next = Math.min(TOTAL_MEGA_TASKS, prev + 1);
      toast(
        'success',
        `Task #${next} Done!`,
        next < TOTAL_MEGA_TASKS
          ? `Task #${next + 1} is loading — please wait up to 2 mins if needed.`
          : 'All 3 tasks done! Upload your 3 join screenshots below.'
      );
      return next;
    });
  }, []);

  const openFallbackTask = async () => {
    if (adBusy) return;
    setAdBusy(true);
    await playAdsgramOrMonetag();
    setAdBusy(false);
    completeOneTask();
  };

  const onMultiFilePick = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    const remaining = 3 - proofImgs.length;
    if (remaining <= 0) {
      return toast('warn', '3/3 Screenshots Selected', 'Remove any photo using × to replace it.');
    }
    const picked = files.slice(0, remaining);
    try {
      const compressed = await Promise.all(picked.map((file) => compressImage(file)));
      setProofImgs((prev) => [...prev, ...compressed].slice(0, 3));
      if (files.length > remaining) {
        toast('warn', 'Max 3 Screenshots', `Added ${picked.length} photo(s). All 3/3 ready!`);
      }
    } catch (err) {
      toast('error', 'Image Error', err.message);
    }
  };

  const removeProof = (idx) => {
    setProofImgs((prev) => prev.filter((_, i) => i !== idx));
  };

  const submitMegaProof = async () => {
    if (!allProofsReady || submittingProof) return;
    setSubmittingProof(true);
    try {
      const r = await fetch('/api/offer-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'submit_mega', initData, screenshots: proofImgs, gems_used: target }),
      });
      const data = await r.json();
      if (!r.ok || !data?.ok) {
        toast('error', 'Submit Failed', data?.error || 'Try again');
      } else {
        toast('success', 'All 3 Proofs Submitted!', `+${MEGA_REWARD_HNR} Cash HNR ($0.03) will credit once Admin approves`);
        setGems(0);
        setTarget(randomTarget());
        setDoneTaskCount(0);
        setProofImgs([]);
        setQuiz(makeMathQ());
        load(true);
      }
    } catch (err) {
      toast('error', 'Network Error', err.message);
    } finally {
      setSubmittingProof(false);
    }
  };

  // Withdraw handlers
  const minHnr = method === 'bep20' ? 2000 : 1000;
  const parsedHnr = Math.floor(Number(hnrInput || 0));
  const destValid =
    method === 'bep20' ? /^0x[a-fA-F0-9]{40}$/.test(dest.trim()) :
    method === 'upi' ? dest.trim().includes('@') && dest.trim().length >= 5 :
    dest.trim().length >= 4;
  const canSwipe = parsedHnr >= minHnr && parsedHnr <= offerBal && destValid && !submittingW;

  const submitWithdraw = async () => {
    if (!canSwipe) return;
    setSubmittingW(true);
    localStorage.setItem(`hnr_dest_${method}`, dest.trim());
    try {
      const r = await fetch('/api/offer-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'request_withdraw', initData, method, hnr: parsedHnr, wallet: dest.trim() }),
      });
      const data = await r.json();
      if (!r.ok || !data?.ok) toast('error', 'Withdraw Failed', data?.error || 'Try again');
      else {
        toast('success', 'Payout Requested!', 'Admin will process your withdrawal within 24h');
        load(true);
      }
    } catch (err) {
      toast('error', 'Network Error', err.message);
    } finally {
      setSubmittingW(false);
    }
  };

  const openMyLead = () => {
    if (!tgId) return toast('warn', 'Telegram Required', 'Open inside Telegram.');
    openLink(`${MYLEAD_OFFERWALL_URL}?player_id=${tgId}`);
  };
  const openSurveys = () => {
    const base = state?.survey_url?.trim();
    if (!base) return toast('warn', 'Surveys', 'Surveys are syncing. Try Super Offer or Mega Offer!');
    const sep = base.includes('?') ? '&' : '?';
    const param = base.includes('theoremreach') ? 'user_id' : 'player_id';
    openLink(tgId ? `${base}${sep}${param}=${tgId}` : base);
  };

  return (
    <div
      className="min-h-screen max-w-md mx-auto pb-24 text-emerald-50 relative overflow-x-hidden"
      style={{
        backgroundColor: '#050A07',
        backgroundImage: 'radial-gradient(circle at 15% 0%, rgba(16,185,129,0.22), transparent 45%), radial-gradient(circle at 90% 25%, rgba(132,204,22,0.14), transparent 40%), linear-gradient(rgba(16,185,129,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(16,185,129,0.04) 1px, transparent 1px)',
        backgroundSize: '100% 100%, 100% 100%, 24px 24px, 24px 24px',
      }}
    >
      {/* Top Cash Mode Header */}
      <header className="sticky top-0 z-30 bg-[#050A07]/95 backdrop-blur-md border-b border-emerald-500/25 px-3.5 py-2.5 flex items-center justify-between gap-2">
        <button onClick={onExit} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-950/80 border border-emerald-500/35 text-[11px] font-bold text-emerald-300 active:scale-95">
          <ArrowLeft size={13} /> Mining
        </button>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399]" />
          <span className="font-display text-sm font-black tracking-wider uppercase text-emerald-300">CASH<span className="text-lime-400">MODE</span></span>
        </div>
        <button onClick={() => load(true)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-[11px] font-extrabold text-emerald-200 num active:scale-95">
          <Coins size={12} className="text-lime-400" /> {f(offerBal)}
          <RefreshCw size={10} className={refreshing ? 'animate-spin ml-0.5' : 'ml-0.5 opacity-70'} />
        </button>
      </header>

      <div className="p-3.5 space-y-3.5">
        {/* Maximalist Vault Strip */}
        <div className="relative overflow-hidden rounded-2xl p-4 bg-gradient-to-br from-[#0B2216] via-[#07150E] to-[#040B07] border-2 border-emerald-500/40 shadow-[0_0_28px_rgba(16,185,129,0.18)]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-black uppercase tracking-wider text-emerald-300">
              <Flame size={11} className="text-lime-400" /> Instant Cash Vault
            </span>
            <span className="text-[10px] font-bold text-emerald-300/80 num">2,000 = $1 / ₹100</span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-black/50 border border-emerald-500/25 p-2.5">
              <p className="text-[9px] uppercase font-bold text-emerald-400/70">Cash Coins</p>
              <p className="num text-lg font-black text-white mt-0.5">{f(offerBal)}</p>
            </div>
            <div className="rounded-xl bg-black/50 border border-emerald-500/25 p-2.5">
              <p className="text-[9px] uppercase font-bold text-emerald-400/70">INR Value</p>
              <p className="num text-lg font-black text-lime-400 mt-0.5">₹{inrVal}</p>
            </div>
            <div className="rounded-xl bg-black/50 border border-emerald-500/25 p-2.5">
              <p className="text-[9px] uppercase font-bold text-emerald-400/70">BEP-20</p>
              <p className="num text-lg font-black text-emerald-300 mt-0.5">${usdtVal}</p>
            </div>
          </div>
        </div>

        {/* ₹500 Campaign: banner on Super / Mega / Walls, full view on its own tab */}
        {sub !== 'campaign' && sub !== 'withdraw' && (
          <button
            onClick={() => setSub('campaign')}
            className="w-full text-left rounded-2xl px-4 py-3 flex items-center gap-3 border-2 border-amber-400/50 bg-gradient-to-r from-[#1A1405] via-[#0B1A10] to-[#07110B] shadow-[0_0_22px_rgba(251,191,36,0.22)] active:scale-[0.98] transition"
          >
            <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 text-[#050A07] grid place-items-center shrink-0 shadow-[0_0_16px_rgba(251,191,36,0.5)]">
              <Trophy size={19} />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-[13px] font-black text-white">🏆 ₹500 Mega Offer Campaign</span>
              <span className="block text-[11px] text-amber-200/75">Top 5 win · tap to see the live race</span>
            </span>
            <ArrowRight size={16} className="text-amber-300 shrink-0" />
          </button>
        )}

        {sub === 'campaign' && (
          <CampaignView
            initData={initData}
            onStartMega={() => { setSub('mega'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
          />
        )}

        {/* TAB 0: SUPER OFFER (AD-FREE OFFERWALL CAMPAIGNS) */}
        {sub === 'super' && (
          <div className="space-y-3.5">
            <div className="rounded-2xl p-4 bg-gradient-to-br from-[#14200A] via-[#0A1810] to-[#050C08] border-2 border-lime-400/50 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-lime-400 to-emerald-500 text-[#050A07] grid place-items-center shadow-[0_0_16px_rgba(163,230,53,0.45)] shrink-0">
                    <Crown size={20} strokeWidth={2.5} />
                  </div>
                  <div>
                    <h2 className="text-sm font-black uppercase tracking-wide text-white">Super Offers Wall</h2>
                    <p className="text-[11px] text-emerald-200/75">Direct high-paying tasks · Zero ads · Paid on verification</p>
                  </div>
                </div>
                <span className="px-2 py-1 rounded-lg bg-lime-400/20 border border-lime-400/50 text-[10px] font-black text-lime-300 num shrink-0">
                  {superOffers.length} Live
                </span>
              </div>
              <p className="text-[11px] text-amber-200/85 bg-amber-500/10 border border-amber-400/30 rounded-xl px-3 py-2 leading-relaxed">
                Complete any offer genuinely using the <b>Start Offer</b> button below &amp; upload proof. Rewards credit directly after partner verification.
              </p>
            </div>

            {superOffers.length === 0 ? (
              <div className="rounded-2xl p-4 bg-[#091810] border-2 border-lime-400/50 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-black text-white">Instant Super Offerwall</h3>
                    <p className="text-[11px] text-emerald-300/80 mt-0.5">Complete apps, surveys &amp; signups. Cash Coins credit automatically.</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-lime-400 text-[#050A07] text-[10px] font-black uppercase">Live</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!tgId) return toast('warn', 'Telegram Required', 'Open inside Telegram.');
                    openLink(`${window.location.origin}/super-offer.html?uid=${tgId}`);
                  }}
                  className="w-full py-2.5 rounded-xl bg-lime-400 text-[#050A07] text-xs font-black uppercase tracking-wide"
                >
                  Open Super Offers →
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {superOffers.map((o) => {
                  const subRow = latestSubByOffer[o.id];
                  const isApproved = subRow?.status === 'approved';
                  const isPending = subRow?.status === 'pending';
                  const isRejected = subRow?.status === 'rejected';
                  const isLocked = isApproved || isPending;
                  const isOpen = expandedOffer === o.id;
                  const inrReward = (Number(o.reward_hnr || 0) / 20).toFixed(2);
                  const previewImg = superProofs[o.id];

                  return (
                    <div
                      key={o.id}
                      className={`rounded-2xl p-4 bg-[#091810] border-2 space-y-3 transition ${
                        isApproved
                          ? 'border-lime-400/60'
                          : isPending
                          ? 'border-amber-400/50'
                          : isOpen
                          ? 'border-lime-400/70 shadow-[0_0_20px_rgba(163,230,53,0.16)]'
                          : 'border-emerald-500/35'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0">
                          <h3 className="text-sm font-black text-white leading-snug">{o.title}</h3>
                          <div className="flex items-center gap-1.5 flex-wrap mt-1">
                            <span className="px-2 py-0.5 rounded-md bg-lime-400 text-[#050A07] num text-[11px] font-black">
                              +{f(o.reward_hnr)} Coins
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 num text-[11px] font-black text-lime-300">
                              ₹{inrReward}
                            </span>
                            {isApproved && (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-500/25 text-lime-300 text-[10px] font-black uppercase">
                                Verified ✓
                              </span>
                            )}
                            {isPending && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-[10px] font-black uppercase">
                                Pending Review
                              </span>
                            )}
                            {isRejected && (
                              <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-300 text-[10px] font-black uppercase">
                                Rejected · Retry
                              </span>
                            )}
                          </div>
                        </div>

                        {!isLocked && (
                          <button
                            type="button"
                            onClick={() => setExpandedOffer(isOpen ? null : o.id)}
                            className={`px-3 py-2 rounded-xl text-[11px] font-black uppercase shrink-0 active:scale-95 transition ${
                              isOpen
                                ? 'bg-emerald-950 border border-emerald-500/40 text-emerald-300'
                                : 'bg-gradient-to-r from-emerald-500 to-lime-400 text-[#050A07]'
                            }`}
                          >
                            {isOpen ? 'Close' : 'Earn →'}
                          </button>
                        )}
                      </div>

                      {isRejected && subRow?.note && (
                        <p className="text-[11px] text-rose-300 bg-rose-950/50 border border-rose-500/35 rounded-xl px-3 py-2">
                          Last attempt rejected: {subRow.note}
                        </p>
                      )}

                      {isOpen && !isLocked && (
                        <div className="pt-2 border-t border-emerald-500/20 space-y-3">
                          <div className="rounded-xl p-3 bg-black/55 border border-emerald-500/25 space-y-1">
                            <p className="text-[10px] font-black uppercase tracking-wider text-emerald-400">How to Complete</p>
                            <p className="text-xs text-emerald-100/90 whitespace-pre-line leading-relaxed">{o.steps}</p>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              if (!tgId) return toast('warn', 'Telegram Required', 'Open inside Telegram.');
                              openLink(buildTrackingUrl(o.tracking_url, tgId));
                            }}
                            className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-lime-400 text-[#050A07] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 active:scale-95 shadow-[0_0_16px_rgba(52,211,153,0.35)]"
                          >
                            Start Offer <ExternalLink size={14} />
                          </button>

                          <div className="rounded-xl p-3 bg-black/55 border border-emerald-500/30 space-y-2.5">
                            <p className="text-[11px] font-black uppercase tracking-wider text-emerald-300">
                              Upload Completion Screenshot
                            </p>
                            <label className="block w-full py-3 px-3 rounded-xl border-2 border-dashed border-emerald-400/50 bg-[#07150E]/80 text-center cursor-pointer hover:border-lime-400 transition">
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => onSuperFilePick(o.id, e)}
                                className="hidden"
                              />
                              <span className="inline-flex items-center gap-2 text-xs font-bold text-emerald-200">
                                <Upload size={14} /> {previewImg ? 'Change Screenshot' : 'Select Proof Screenshot'}
                              </span>
                            </label>

                            {previewImg && (
                              <img
                                src={previewImg}
                                alt="Offer proof"
                                className="w-full max-h-44 object-contain rounded-lg border border-emerald-500/40 bg-black"
                              />
                            )}

                            <button
                              type="button"
                              disabled={!previewImg || submittingSuperId === o.id}
                              onClick={() => submitSuperProof(o)}
                              className={`w-full py-3 rounded-xl font-black text-xs uppercase tracking-wider transition ${
                                previewImg && submittingSuperId !== o.id
                                  ? 'bg-lime-400 text-[#050A07] active:scale-95'
                                  : 'bg-emerald-950 text-emerald-500/60 border border-emerald-800 cursor-not-allowed'
                              }`}
                            >
                              {submittingSuperId === o.id
                                ? 'Submitting Proof…'
                                : `Submit Proof (+${f(o.reward_hnr)} Coins)`}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Super Offer Submission History */}
            {superSubs.length > 0 && (
              <div className="rounded-2xl p-4 bg-[#091810] border border-emerald-500/30 space-y-2">
                <p className="text-xs font-black uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-lime-400" /> Your Super Offer Proofs
                </p>
                <div className="divide-y divide-emerald-500/15">
                  {superSubs.map((s) => (
                    <div key={s.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-white truncate">{s.offer_title}</p>
                        <p className="text-[10px] text-emerald-400/65 num">
                          +{f(s.reward_hnr)} Coins (₹{(Number(s.reward_hnr || 0) / 20).toFixed(2)}) · {new Date(s.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase shrink-0 ${
                        s.status === 'approved' ? 'bg-emerald-500/20 text-lime-300 border border-emerald-400/40' :
                        s.status === 'rejected' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' :
                        'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      }`}>{s.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 1: MEGA OFFER */}
        {sub === 'mega' && (
          <div className="space-y-3.5">
            <div className="rounded-2xl p-4 bg-[#091810] border-2 border-emerald-500/40 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-lime-400 text-[#050A07] grid place-items-center shadow-[0_0_16px_rgba(16,185,129,0.5)]">
                    <Gem size={20} strokeWidth={2.5} />
                  </div>
                  <div>
                    <h2 className="text-sm font-black uppercase tracking-wide text-white">Mega Offer Quest</h2>
                    <p className="text-[11px] text-emerald-300/75">Collect {target} Gems → 3 Tasks (+{MEGA_REWARD_HNR} Coins / $0.03)</p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400/50 num text-xs font-black text-lime-300">
                  {Math.min(gems, target)}/{target} 💎
                </span>
              </div>

              <div className="h-2.5 rounded-full bg-black/70 border border-emerald-500/30 overflow-hidden p-0.5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-lime-400 to-emerald-300 transition-all duration-300"
                  style={{ width: `${Math.min(100, (gems / target) * 100)}%` }}
                />
              </div>

              {!taskUnlocked ? (
                <div className="rounded-2xl p-4 bg-black/60 border border-emerald-500/30 space-y-3.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-emerald-400 flex items-center gap-1"><Calculator size={13} /> Solve to Claim Gem</span>
                    <span className="num text-emerald-300/70">Quiz #{gems + 1} of {target}</span>
                  </div>

                  <div className="py-4 rounded-xl bg-[#07150E] border border-emerald-400/30 text-center">
                    <p className="num text-3xl font-black tracking-wider text-lime-300">{quiz.text}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {quiz.options.map((opt) => {
                      const isCorrect = answered && opt === quiz.ans;
                      const isWrong = wrongOpt === opt;
                      return (
                        <button
                          key={opt}
                          onClick={() => pickOption(opt)}
                          className={`py-3 rounded-xl num text-lg font-black border-2 transition active:scale-95 ${
                            isCorrect
                              ? 'bg-emerald-500 text-[#050A07] border-lime-300 shadow-[0_0_16px_rgba(16,185,129,0.6)]'
                              : isWrong
                              ? 'bg-rose-950/80 text-rose-300 border-rose-500'
                              : 'bg-[#0C1F15] text-emerald-100 border-emerald-500/35 hover:border-emerald-400'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {answered && (
                    <button
                      disabled={adBusy}
                      onClick={claimGem}
                      className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 via-lime-400 to-emerald-400 text-[#050A07] font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(52,211,153,0.45)] active:scale-95"
                    >
                      <Gem size={16} /> {adBusy ? 'Loading Ad…' : 'Claim +1 Gem (Watch Ad)'}
                    </button>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl p-4 bg-gradient-to-b from-emerald-950/90 to-black border-2 border-lime-400/60 space-y-3.5">
                  <div className="flex items-center justify-between flex-wrap gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full bg-lime-400 text-[#050A07] text-[10px] font-black uppercase">
                      3 Tasks ({doneTaskCount}/3 Done)
                    </span>
                    <span className="num text-xs font-black text-lime-300">+{MEGA_REWARD_HNR} Cash HNR ($0.03 / ₹3)</span>
                  </div>
                  <p className="text-xs text-emerald-100/90 leading-relaxed">
                    1. Complete <b>3 sponsor tasks one by one</b> below &amp; take a <b>join screenshot</b> of each.<br />
                    2. Upload all <b>3 screenshots together</b> to claim <b>+{MEGA_REWARD_HNR} Coins ($0.03)</b>!
                  </p>

                  <AdsgramTaskQueue
                    doneCount={doneTaskCount}
                    busy={adBusy}
                    onStepDone={completeOneTask}
                    onFallbackOpen={openFallbackTask}
                  />

                  <div className="rounded-xl p-3 bg-black/65 border border-emerald-500/35 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-wider text-emerald-300">
                        Upload 3 Join Screenshots
                      </span>
                      <span className={`num text-[11px] font-black ${allProofsReady ? 'text-lime-300' : 'text-amber-300'}`}>
                        {uploadedCount}/3 Selected
                      </span>
                    </div>

                    {uploadedCount < 3 && (
                      <label className="block w-full py-3.5 px-3 rounded-xl border-2 border-dashed border-emerald-400/50 bg-[#07150E]/80 text-center cursor-pointer hover:border-lime-400 transition">
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={onMultiFilePick}
                          className="hidden"
                        />
                        <span className="inline-flex items-center gap-2 text-xs font-bold text-emerald-200">
                          <Upload size={15} />
                          {uploadedCount === 0
                            ? 'Select All 3 Screenshots Together'
                            : `Add ${3 - uploadedCount} More Screenshot${3 - uploadedCount === 1 ? '' : 's'}`}
                        </span>
                      </label>
                    )}

                    {uploadedCount > 0 && (
                      <div className="grid grid-cols-3 gap-2">
                        {proofImgs.map((src, i) => (
                          <div key={i} className="relative rounded-lg overflow-hidden border border-emerald-500/40 bg-black">
                            <span className="absolute top-1 left-1 z-10 px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-black text-lime-300">
                              #{i + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeProof(i)}
                              className="absolute top-1 right-1 z-10 w-5 h-5 rounded-full bg-rose-600 text-white grid place-items-center"
                            >
                              <X size={11} />
                            </button>
                            <img src={src} alt={`Proof ${i + 1}`} className="w-full h-24 object-cover" />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    disabled={!allProofsReady || submittingProof}
                    onClick={submitMegaProof}
                    className={`w-full py-3.5 rounded-xl font-black text-xs uppercase tracking-wider transition ${
                      allProofsReady && !submittingProof
                        ? 'bg-lime-400 text-[#050A07] shadow-[0_0_20px_rgba(163,230,53,0.45)] active:scale-95'
                        : 'bg-emerald-950 text-emerald-500/60 border border-emerald-800 cursor-not-allowed'
                    }`}
                  >
                    {submittingProof
                      ? 'Submitting All 3 Proofs…'
                      : allProofsReady
                      ? `Submit All 3 Proofs for +${MEGA_REWARD_HNR} Coins ($0.03)`
                      : `Select 3 Join Screenshots (${uploadedCount}/3)`}
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-2xl p-4 bg-[#091810] border border-emerald-500/30 space-y-2.5">
              <p className="text-xs font-black uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-lime-400" /> Your Mega Offer Proofs
              </p>
              {(state?.mega_submissions || []).length === 0 ? (
                <p className="text-xs text-emerald-400/50 text-center py-2">No submissions yet. Complete the gems above!</p>
              ) : (
                <div className="divide-y divide-emerald-500/15">
                  {state.mega_submissions.map((m) => (
                    <div key={m.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-bold text-white">Mega Task (+{m.reward_hnr} Coins · ${(Number(m.reward_hnr || 60) / RATE).toFixed(2)})</p>
                        <p className="text-[10px] text-emerald-400/60">{new Date(m.created_at).toLocaleString()}</p>
                      </div>
                      <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase ${
                        m.status === 'approved' ? 'bg-emerald-500/20 text-lime-300 border border-emerald-400/40' :
                        m.status === 'rejected' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' :
                        'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      }`}>{m.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: OFFERWALLS & SURVEYS */}
        {sub === 'offerwalls' && (
          <div className="space-y-3.5">
            <div className="rounded-2xl p-4 bg-[#091810] border-2 border-emerald-500/40 space-y-3.5">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-500 to-lime-400 text-[#050A07] grid place-items-center shrink-0">
                  <Sparkles size={20} />
                </div>
                <div>
                  <h2 className="text-sm font-black text-white uppercase">MyLead Offerwall</h2>
                  <p className="text-[11px] text-emerald-300/75 mt-0.5">Install apps &amp; complete game tasks for instant Cash Coins.</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                {[['Quick App', '+200–600'], ['Game Level', '+2,500'], ['Mega Quest', '+9,000']].map(([t, v]) => (
                  <div key={t} className="rounded-xl p-2 bg-black/60 border border-emerald-500/25">
                    <p className="text-[9px] uppercase font-bold text-emerald-400/70">{t}</p>
                    <p className="num text-xs font-black text-lime-300 mt-0.5">{v}</p>
                  </div>
                ))}
              </div>
              <button onClick={openMyLead} className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-lime-400 text-[#050A07] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 active:scale-95">
                Launch Offerwall <ExternalLink size={15} />
              </button>
            </div>

            <div className="rounded-2xl p-4 bg-[#091810] border border-emerald-500/35 space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-lime-300 grid place-items-center shrink-0">
                  <ClipboardList size={20} />
                </div>
                <div>
                  <h2 className="text-sm font-black text-white uppercase">Paid Surveys</h2>
                  <p className="text-[11px] text-emerald-300/75 mt-0.5">Quick 3–8 min surveys paying +400 to +1,800 Cash Coins.</p>
                </div>
              </div>
              <button onClick={openSurveys} className="w-full py-3 rounded-xl bg-emerald-950 border border-emerald-400/50 text-emerald-200 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 active:scale-95">
                Open Surveys <ExternalLink size={15} />
              </button>
            </div>

            <div className="rounded-2xl p-4 bg-[#091810] border border-emerald-500/25 space-y-2">
              <p className="text-xs font-black uppercase text-emerald-300 flex items-center gap-1.5"><TrendingUp size={14} /> Recent Cash Credits</p>
              {(state?.credits || []).length === 0 ? (
                <p className="text-xs text-emerald-400/50 text-center py-2">No credits yet.</p>
              ) : (
                <div className="divide-y divide-emerald-500/15">
                  {state.credits.map((c) => (
                    <div key={c.id} className="py-2 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-bold capitalize text-white">{c.source.replace('_', ' ')}</p>
                        <p className="text-[10px] text-emerald-400/60">{new Date(c.created_at).toLocaleString()}</p>
                      </div>
                      <span className="num font-black text-lime-400">+{f(c.hnr_amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: WITHDRAW (UPI / REDEEM / BEP-20) */}
        {sub === 'withdraw' && (
          <div className="space-y-3.5">
            <div className="rounded-2xl p-4 bg-[#091810] border-2 border-emerald-500/40 space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black uppercase text-white">Instant Cashout</h2>
                <span className="text-[10px] font-bold text-lime-300 num">1,000 = ₹50 · 2,000 = $1</span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {[
                  ['upi', 'UPI (INR)', Smartphone, 'Min ₹50'],
                  ['redeem', 'Play Store', Gift, 'Min ₹50'],
                  ['bep20', 'BEP-20', Wallet, 'Min $1'],
                ].map(([k, lbl, Icn, tag]) => (
                  <button
                    key={k}
                    onClick={() => setMethod(k)}
                    className={`p-2.5 rounded-xl border text-center transition active:scale-95 ${
                      method === k
                        ? 'bg-emerald-500/20 border-lime-400 text-white shadow-[0_0_14px_rgba(16,185,129,0.3)]'
                        : 'bg-black/50 border-emerald-500/25 text-emerald-400/70'
                    }`}
                  >
                    <Icn size={16} className="mx-auto mb-1 text-lime-400" />
                    <p className="text-[11px] font-black">{lbl}</p>
                    <p className="text-[9px] opacity-75">{tag}</p>
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] font-bold text-emerald-300">
                  <span>Coins to Withdraw</span>
                  <span className="num text-lime-300">
                    {method === 'bep20'
                      ? `Receive: $${(parsedHnr / RATE).toFixed(2)} USDT`
                      : `Receive: ₹${Math.floor((parsedHnr / RATE) * 100)} INR`}
                  </span>
                </div>
                <input
                  type="number" min={minHnr} step={100} value={hnrInput}
                  onChange={(e) => setHnrInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/70 border border-emerald-500/40 text-white num font-black text-base outline-none focus:border-lime-400"
                />
                <div className="grid grid-cols-4 gap-1.5">
                  {(method === 'bep20'
                    ? [['2000', '$1'], ['4000', '$2'], ['10000', '$5'], [String(Math.max(2000, Math.floor(offerBal))), 'MAX']]
                    : [['1000', '₹50'], ['2000', '₹100'], ['5000', '₹250'], [String(Math.max(1000, Math.floor(offerBal))), 'MAX']]
                  ).map(([val, tag]) => (
                    <button key={tag} type="button" onClick={() => setHnrInput(val)} className={`py-1.5 rounded-lg text-[11px] font-black border ${String(hnrInput) === val ? 'bg-lime-400 text-[#050A07] border-lime-400' : 'bg-black/50 text-emerald-300 border-emerald-500/30'}`}>
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-emerald-300 block">
                  {method === 'bep20' ? 'BEP-20 USDT Address (0x...)' : method === 'upi' ? 'Your UPI ID (e.g. name@ybl)' : 'Email / Phone for Play Store Code'}
                </label>
                <input
                  value={dest} onChange={(e) => setDest(e.target.value)}
                  placeholder={method === 'bep20' ? '0x...' : method === 'upi' ? 'yourname@upi' : 'you@gmail.com'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/70 border border-emerald-500/40 text-white text-xs font-semibold outline-none focus:border-lime-400"
                />
              </div>

              <SwipeWithdraw
                disabled={!canSwipe}
                busy={submittingW}
                label={
                  offerBal < minHnr ? `Need ${f(minHnr - offerBal)} more Coins` :
                  !destValid ? `Enter valid ${method.toUpperCase()} details` :
                  parsedHnr > offerBal ? 'Exceeds balance' :
                  `Swipe to Withdraw →`
                }
                sub="Admin verifies & sends payout within 24 hours"
                onConfirm={submitWithdraw}
              />
            </div>

            <div className="rounded-2xl p-4 bg-[#091810] border border-emerald-500/25 space-y-2">
              <p className="text-xs font-black uppercase text-emerald-300 flex items-center gap-1.5"><Coins size={14} /> Payout History</p>
              {(state?.withdrawals || []).length === 0 ? (
                <p className="text-xs text-emerald-400/50 text-center py-2">No withdrawals yet.</p>
              ) : (
                <div className="divide-y divide-emerald-500/15">
                  {state.withdrawals.map((w) => {
                    const isInr = String(w.wallet || '').startsWith('[UPI]') || String(w.wallet || '').startsWith('[REDEEM]');
                    return (
                      <div key={w.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="font-black text-white num">
                            {isInr ? `₹${Math.round((w.hnr_amount / RATE) * 100)} INR` : `$${Number(w.usdt_amount).toFixed(2)} USDT`}
                            <span className="text-emerald-400/60 font-semibold ml-1.5">({f(w.hnr_amount)} Coins)</span>
                          </p>
                          <p className="text-[10px] text-emerald-300/60 truncate">{w.wallet}</p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase shrink-0 ${
                          w.status === 'approved' ? 'bg-emerald-500/20 text-lime-300' :
                          w.status === 'rejected' ? 'bg-rose-500/20 text-rose-300' :
                          'bg-amber-500/20 text-amber-300'
                        }`}>
                          {w.status === 'approved' ? 'Paid' : w.status === 'rejected' ? 'Refunded' : 'Pending'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Dedicated Cash Mode Bottom Navigation (5 Tabs) */}
      <nav className="fixed bottom-0 inset-x-0 max-w-md mx-auto z-30 grid grid-cols-5 px-1.5 pt-2 pb-[max(env(safe-area-inset-bottom),10px)] bg-[#050A07]/95 backdrop-blur-md border-t border-emerald-500/30">
        {[
          ['super', 'Super', Crown],
          ['mega', 'Mega', Gem],
          ['campaign', '₹500', Trophy],
          ['offerwalls', 'Walls', Sparkles],
          ['withdraw', 'Withdraw', Wallet],
        ].map(([k, lbl, Icn]) => {
          const active = sub === k;
          return (
            <button key={k} onClick={() => setSub(k)} className="flex flex-col items-center gap-1 active:scale-95 transition">
              <span className={`w-10 h-8 rounded-xl grid place-items-center transition ${active ? 'bg-gradient-to-r from-emerald-500 to-lime-400 text-[#050A07] shadow-[0_0_16px_rgba(52,211,153,0.5)]' : k === 'campaign' ? 'text-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.6)] animate-pulse' : 'text-emerald-500/60'}`}>
                <Icn size={17} />
              </span>
              <span className={`text-[9px] font-black uppercase tracking-wider ${active ? 'text-lime-300' : k === 'campaign' ? 'text-amber-300' : 'text-emerald-500/60'}`}>{lbl}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
