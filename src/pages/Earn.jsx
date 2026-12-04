import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Sparkles, ClipboardList, Wallet, ArrowRight, Check, ExternalLink, RefreshCw,
  ShieldCheck, Coins, Flame, Zap, Clock, CheckCircle2, XCircle, TrendingUp, Lock, Info
} from 'lucide-react';
import { openLink } from '../lib/tg';
import { Sk, Pill, f, toast } from '../components/ui.jsx';

const MYLEAD_OFFERWALL_URL = 'https://reward-me.eu/691df650-efa9-11f1-9313-129a1c289511';
const RATE = 2000; // 2,000 Cash HNR = $1.00 USDT

function SwipeWithdraw({ disabled, busy, label, sub, onConfirm }) {
  const trackRef = useRef(null);
  const thumbRef = useRef(null);
  const fillRef = useRef(null);
  const textRef = useRef(null);
  const drag = useRef({ active: false, startX: 0, maxX: 1, curX: 0 });
  const [done, setDone] = useState(false);

  const applyX = (x, animate = false) => {
    const t = thumbRef.current;
    const fl = fillRef.current;
    const tx = textRef.current;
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
    if (tx) {
      tx.style.opacity = String(Math.max(0, 1 - pct * 1.4));
    }
  };

  useEffect(() => {
    if (!busy && done) {
      const id = setTimeout(() => {
        setDone(false);
        drag.current.curX = 0;
        applyX(0, true);
      }, 600);
      return () => clearTimeout(id);
    }
  }, [busy, done]);

  const onDown = (e) => {
    if (disabled || busy || done) return;
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    drag.current.maxX = Math.max(1, rect.width - 64);
    drag.current.active = true;
    drag.current.startX = e.clientX;
    drag.current.curX = 0;
    track.setPointerCapture?.(e.pointerId);
    window.Telegram?.WebApp?.HapticFeedback?.selectionChanged?.();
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
    const ratio = drag.current.curX / drag.current.maxX;
    if (ratio >= 0.82) {
      applyX(drag.current.maxX, true);
      setDone(true);
      window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('heavy');
      onConfirm?.();
    } else {
      drag.current.curX = 0;
      applyX(0, true);
    }
  };

  return (
    <div className="space-y-1.5">
      <div
        ref={trackRef}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        style={{ touchAction: 'none' }}
        className={`relative h-[60px] rounded-2xl p-1 select-none overflow-hidden border-2 transition ${
          disabled
            ? 'bg-slate-100 border-slate-200 opacity-70 cursor-not-allowed'
            : 'bg-gradient-to-r from-slate-900 via-violet-950 to-emerald-950 border-violet-400/50 shadow-glow-violet cursor-grab active:cursor-grabbing'
        }`}
      >
        <div
          ref={fillRef}
          style={{ width: 56 }}
          className="pointer-events-none absolute inset-y-1 left-1 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400 opacity-90"
        />
        <div
          ref={textRef}
          className="pointer-events-none absolute inset-0 flex items-center justify-center pl-12 pr-4"
        >
          <span className={`text-xs font-extrabold tracking-wide ${disabled ? 'text-slate-400' : 'text-white'}`}>
            {busy ? 'Submitting payout…' : label}
          </span>
        </div>
        <div
          ref={thumbRef}
          style={{ transform: 'translate3d(0,0,0)', willChange: 'transform' }}
          className={`relative z-10 w-[52px] h-[48px] rounded-xl grid place-items-center shadow-lg ${
            disabled
              ? 'bg-slate-300 text-slate-500'
              : 'bg-white text-emerald-600 ring-2 ring-emerald-300'
          }`}
        >
          {busy || done ? <Check size={20} strokeWidth={3} /> : disabled ? <Lock size={17} /> : <ArrowRight size={20} strokeWidth={2.75} />}
        </div>
      </div>
      {sub && <p className="text-[11px] text-center font-medium text-slate-500">{sub}</p>}
    </div>
  );
}

export default function Earn() {
  const [sub, setSub] = useState('offerwalls');
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hnrInput, setHnrInput] = useState('2000');
  const [wallet, setWallet] = useState(() => localStorage.getItem('hnr_bep20_wallet') || '');
  const [submitting, setSubmitting] = useState(false);

  const initData = window.Telegram?.WebApp?.initData || '';
  const fallbackTgId = window.Telegram?.WebApp?.initDataUnsafe?.user?.id;

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    else setRefreshing(true);
    try {
      const r = await fetch('/api/offer-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'get_state', initData }),
      });
      const data = await r.json();
      if (data?.ok) setState(data);
      else if (!quiet) toast('warn', 'Earn Hub', data?.error || 'Could not load balance');
    } catch (e) {
      if (!quiet) toast('error', 'Network error', e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [initData]);

  useEffect(() => { load(); }, [load]);

  const tgId = state?.tg_id || fallbackTgId;
  const offerBal = Number(state?.offer_points || 0);
  const usdtBal = offerBal / RATE;
  const pctToOne = Math.min(100, Math.round((offerBal / RATE) * 100));

  const openMyLead = () => {
    if (!tgId) return toast('warn', 'Telegram Required', 'Open HanuraCoin inside Telegram.');
    openLink(`${MYLEAD_OFFERWALL_URL}?player_id=${tgId}`);
  };

  const openSurveys = () => {
    const base = state?.survey_url?.trim();
    if (!base) return toast('warn', 'Surveys Syncing', 'Daily survey wall is being connected. Check Offerwalls meanwhile!');
    const sep = base.includes('?') ? '&' : '?';
    openLink(tgId ? `${base}${sep}player_id=${tgId}` : base);
  };

  const parsedHnr = Math.floor(Number(hnrInput || 0));
  const receiveUsdt = parsedHnr >= RATE ? (parsedHnr / RATE).toFixed(2) : '0.00';
  const walletValid = /^0x[a-fA-F0-9]{40}$/.test(wallet.trim());
  const canSwipe = parsedHnr >= RATE && parsedHnr <= offerBal && walletValid && !submitting;

  const submitWithdraw = async () => {
    if (!canSwipe) return;
    setSubmitting(true);
    localStorage.setItem('hnr_bep20_wallet', wallet.trim());
    try {
      const r = await fetch('/api/offer-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'request_withdraw', initData, hnr: parsedHnr, wallet: wallet.trim() }),
      });
      const data = await r.json();
      if (!r.ok || !data?.ok) {
        toast('error', 'Swap Failed', data?.error || 'Try again');
      } else {
        toast('success', 'Payout Requested!', `$${Number(data.withdrawal.usdt_amount).toFixed(2)} USDT queued for BEP-20 payout`);
        await load(true);
      }
    } catch (e) {
      toast('error', 'Network error', e.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !state) {
    return <div className="p-4 space-y-3.5"><Sk c="h-44" /><Sk c="h-12" /><Sk c="h-52" /></div>;
  }

  return (
    <div className="p-4 space-y-4 pb-24">
      {/* Maximalist Cash Vault Hero */}
      <div className="relative overflow-hidden rounded-[26px] p-5 text-white bg-gradient-to-br from-violet-600 via-fuchsia-600 to-amber-500 shadow-hero border border-white/25">
        <span
          className="pointer-events-none absolute inset-0 opacity-[.12]"
          style={{ backgroundImage: 'radial-gradient(circle at 20% 20%, #fff 1px, transparent 1px), repeating-linear-gradient(135deg,#fff 0 1px,transparent 1px 18px)', backgroundSize: '18px 18px, auto' }}
        />
        <span className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-amber-300/35 blur-2xl" />
        <span className="pointer-events-none absolute -bottom-12 -left-8 w-40 h-40 rounded-full bg-cyan-300/30 blur-2xl" />

        <div className="relative flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/25 backdrop-blur-sm border border-white/20 text-[10px] font-bold uppercase tracking-wider">
            <Flame size={12} className="text-amber-300" /> Instant USDT Vault
          </div>
          <button
            onClick={() => load(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 border border-white/25 text-[10px] font-bold active:scale-95 transition"
          >
            <RefreshCw size={11} className={refreshing ? 'animate-spin' : ''} /> Sync
          </button>
        </div>

        <div className="relative mt-4 grid grid-cols-2 gap-3 items-end">
          <div>
            <p className="text-[10px] uppercase tracking-widest font-semibold text-white/80">Cash HNR Balance</p>
            <p className="num text-[30px] font-extrabold leading-none mt-1.5 drop-shadow-sm">{f(offerBal)}</p>
            <p className="text-[10px] text-white/75 mt-1">Offerwalls &amp; Surveys only</p>
          </div>
          <div className="text-right border-l border-white/20 pl-3">
            <p className="text-[10px] uppercase tracking-widest font-semibold text-white/80">BEP-20 Value</p>
            <p className="num text-[26px] font-extrabold leading-none mt-1.5 text-emerald-200">${usdtBal.toFixed(2)}</p>
            <p className="text-[10px] font-bold text-amber-200 mt-1">2,000 HNR = $1 USDT</p>
          </div>
        </div>

        <div className="relative mt-4 space-y-1.5">
          <div className="flex justify-between text-[10px] font-bold text-white/90">
            <span>{offerBal >= RATE ? '🎉 Ready to Swipe & Withdraw!' : `Next $1.00 USDT unlock`}</span>
            <span className="num">{Math.min(offerBal, RATE).toLocaleString()} / 2,000 HNR</span>
          </div>
          <div className="h-2 rounded-full bg-black/25 overflow-hidden p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-300 via-cyan-200 to-amber-200 transition-all duration-500"
              style={{ width: `${pctToOne}%` }}
            />
          </div>
        </div>
      </div>

      {/* 3-Tab Maximalist Switcher */}
      <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-white border border-slate-200 shadow-card">
        {[
          ['offerwalls', 'Offerwalls', Sparkles, 'from-violet-600 to-fuchsia-600'],
          ['surveys', 'Surveys', ClipboardList, 'from-sky-500 to-indigo-600'],
          ['withdraw', 'Withdraw', Wallet, 'from-emerald-500 to-teal-600'],
        ].map(([k, label, Icn, grad]) => {
          const active = sub === k;
          return (
            <button
              key={k}
              onClick={() => setSub(k)}
              className={`relative py-2.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 ${
                active
                  ? `bg-gradient-to-r ${grad} text-white shadow-md`
                  : 'text-slate-500 hover:bg-slate-50'
              }`}
            >
              <Icn size={14} />
              <span>{label}</span>
              {k === 'withdraw' && offerBal >= RATE && !active && (
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              )}
            </button>
          );
        })}
      </div>

      {/* SECTION 1: OFFERWALLS (ZERO LAG) */}
      {sub === 'offerwalls' && (
        <div className="space-y-3.5">
          <div className="relative overflow-hidden rounded-3xl p-4 bg-white border-2 border-violet-200 shadow-card space-y-4">
            <span className="pointer-events-none absolute -top-10 -right-10 w-32 h-32 rounded-full bg-violet-200/50 blur-2xl" />
            <div className="relative flex items-start gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-600 via-fuchsia-500 to-pink-500 shadow-glow-violet grid place-items-center text-white shrink-0">
                <Sparkles size={22} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h2 className="text-[15px] font-extrabold text-ink">MyLead Premium Wall</h2>
                  <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-rose-500 text-white text-[9px] font-extrabold uppercase tracking-wider">HOT</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">Install trending apps &amp; hit game milestones for instant withdrawable Cash HNR.</p>
              </div>
            </div>

            <div className="relative grid grid-cols-3 gap-2">
              {[
                ['Quick App', '+180–600', 'HNR'],
                ['Game Level', '+2,500', 'HNR'],
                ['Mega Quest', '+9,000', 'HNR'],
              ].map(([t, v, u]) => (
                <div key={t} className="rounded-xl p-2.5 bg-gradient-to-b from-violet-50 to-white border border-violet-100 text-center">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-violet-500">{t}</p>
                  <p className="num text-xs font-extrabold text-ink mt-1">{v}</p>
                  <p className="text-[9px] font-semibold text-emerald-600">{u}</p>
                </div>
              ))}
            </div>

            <button
              onClick={openMyLead}
              className="relative w-full py-3.5 rounded-2xl font-extrabold text-sm text-white bg-gradient-to-r from-violet-600 via-fuchsia-600 to-pink-500 shadow-glow-violet flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              Launch Offerwall Now <ExternalLink size={16} />
            </button>

            <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 px-1">
              <span className="inline-flex items-center gap-1 text-emerald-700"><ShieldCheck size={12} /> Auto-tracked via ID</span>
              <span>Smooth native browser · Zero lag</span>
            </div>
          </div>

          <div className="card p-4 space-y-2.5">
            <p className="text-xs font-extrabold text-ink flex items-center gap-1.5">
              <TrendingUp size={14} className="text-violet-600" /> Recent Cash Credits
            </p>
            {(state?.credits || []).length === 0 ? (
              <p className="text-xs text-slate-400 py-3 text-center">Complete your first offer above — rewards credit here automatically!</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {state.credits.map((c) => (
                  <div key={c.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold capitalize text-ink">{c.source.replace('_', ' ')}</p>
                      <p className="text-[10px] text-slate-400">{new Date(c.created_at).toLocaleString()}</p>
                    </div>
                    <span className="num font-extrabold text-emerald-600">+{f(c.hnr_amount)} HNR</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: SURVEYS */}
      {sub === 'surveys' && (
        <div className="space-y-3.5">
          <div className="relative overflow-hidden rounded-3xl p-5 bg-white border-2 border-sky-200 shadow-card space-y-4">
            <span className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-sky-200/50 blur-2xl" />
            <div className="relative flex items-start gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-600 shadow-glow-sky grid place-items-center text-white shrink-0">
                <ClipboardList size={22} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-[15px] font-extrabold text-ink">Paid Opinion Surveys</h2>
                  <Pill c={state?.survey_url ? 'green' : 'amber'}>{state?.survey_url ? 'LIVE' : 'SETUP'}</Pill>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">Answer quick 3–8 min surveys and earn direct withdrawable Cash HNR.</p>
              </div>
            </div>

            <div className="relative grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl p-3 bg-sky-50/80 border border-sky-100">
                <p className="text-[10px] font-bold uppercase text-sky-600">Avg. Reward</p>
                <p className="num text-base font-extrabold text-ink mt-0.5">+400 – 1,800 HNR</p>
              </div>
              <div className="rounded-2xl p-3 bg-emerald-50/80 border border-emerald-100">
                <p className="text-[10px] font-bold uppercase text-emerald-600">Payout Pool</p>
                <p className="num text-base font-extrabold text-emerald-700 mt-0.5">BEP-20 USDT</p>
              </div>
            </div>

            <button
              onClick={openSurveys}
              className={`w-full py-3.5 rounded-2xl font-extrabold text-sm text-white flex items-center justify-center gap-2 active:scale-[0.98] transition ${
                state?.survey_url
                  ? 'bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 shadow-glow-sky'
                  : 'bg-slate-400'
              }`}
            >
              {state?.survey_url ? <>Start Daily Surveys <ExternalLink size={16} /></> : 'Surveys Connecting Soon…'}
            </button>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex gap-2 text-[11px] text-slate-600">
              <Info size={14} className="shrink-0 mt-0.5 text-sky-500" />
              <span>Answer honestly &amp; avoid VPNs — completed surveys automatically add to your withdrawable Cash HNR vault.</span>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: SWIPE TO WITHDRAW (BEP-20 USDT) */}
      {sub === 'withdraw' && (
        <div className="space-y-3.5">
          <div className="rounded-3xl p-4 bg-white border-2 border-emerald-200 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-[15px] font-extrabold text-ink">Swap Cash HNR → USDT</h2>
                <p className="text-[11px] text-slate-500">BEP-20 (BSC) · Min 2,000 HNR = $1.00</p>
              </div>
              <Pill c="green">BEP-20</Pill>
            </div>

            <div className="rounded-2xl p-3 bg-amber-50 border border-amber-200 flex gap-2 text-[11px] font-medium text-amber-800">
              <ShieldCheck size={15} className="shrink-0 mt-0.5 text-amber-600" />
              <span>Only <b>Offerwall &amp; Survey HNR</b> ({f(offerBal)} HNR) can be withdrawn here. Mining &amp; Referral HNR ({f(state?.mining_points || 0)} HNR) stays in your Airdrop balance.</span>
            </div>

            {/* Amount + Presets */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                <span>Cash HNR to Swap</span>
                <span className="num text-emerald-700">Receive: ${receiveUsdt} USDT</span>
              </div>
              <input
                type="number"
                min={RATE}
                step={100}
                value={hnrInput}
                onChange={(e) => setHnrInput(e.target.value)}
                className="input num text-base font-extrabold"
                placeholder="2000"
              />
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  ['2000', '$1'],
                  ['4000', '$2'],
                  ['10000', '$5'],
                  [String(Math.max(RATE, Math.floor(offerBal))), 'MAX'],
                ].map(([val, tag]) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setHnrInput(val)}
                    className={`py-1.5 rounded-xl text-[11px] font-bold border transition active:scale-95 ${
                      String(hnrInput) === val
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            {/* BEP-20 Address */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-600 block">Your USDT BEP-20 Wallet Address</label>
              <input
                value={wallet}
                onChange={(e) => setWallet(e.target.value)}
                placeholder="0x... (Binance / Trust Wallet BEP-20)"
                className="input num text-xs"
              />
            </div>

            {/* 60fps Swipe Slider */}
            <SwipeWithdraw
              disabled={!canSwipe}
              busy={submitting}
              label={
                offerBal < RATE
                  ? `Need ${f(RATE - offerBal)} more Cash HNR`
                  : !walletValid
                  ? 'Enter valid 0x BEP-20 address'
                  : parsedHnr > offerBal
                  ? 'Amount exceeds Cash HNR'
                  : `Swipe to Withdraw $${receiveUsdt} USDT →`
              }
              sub="2,000 Cash HNR = $1.00 USDT · Admin reviews & sends BEP-20 within 24h"
              onConfirm={submitWithdraw}
            />
          </div>

          {/* User Withdrawal History */}
          <div className="card p-4 space-y-2.5">
            <p className="text-xs font-extrabold text-ink flex items-center gap-1.5">
              <Coins size={14} className="text-emerald-600" /> Your Payout Requests
            </p>
            {(state?.withdrawals || []).length === 0 ? (
              <p className="text-xs text-slate-400 py-3 text-center">No USDT withdrawals yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {state.withdrawals.map((w) => (
                  <div key={w.id} className="py-3 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-extrabold text-ink num">${Number(w.usdt_amount).toFixed(2)} USDT <span className="font-semibold text-slate-400">({f(w.hnr_amount)} HNR)</span></p>
                      <p className="num text-[10px] text-slate-400 truncate mt-0.5">{w.wallet}</p>
                      <p className="text-[10px] text-slate-400">{new Date(w.created_at).toLocaleString()}</p>
                    </div>
                    <Pill c={w.status === 'approved' ? 'green' : w.status === 'rejected' ? 'rose' : 'amber'}>
                      {w.status === 'approved' ? <><CheckCircle2 size={11} />Paid</> : w.status === 'rejected' ? <><XCircle size={11} />Refunded</> : <><Clock size={11} />Pending</>}
                    </Pill>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
