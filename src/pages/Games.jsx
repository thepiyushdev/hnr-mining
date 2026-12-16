/* Games — Arcade hub (Play Coins only: no cash value, cannot be withdrawn).
   All outcomes are decided on the server (api/_games.js); this file only renders
   state and sends taps. Talks to /api/mining-hub via hubCall('game_*'). */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Palette, Plane, Dices, Coins, Gift, Info, X, ShieldCheck, ArrowRight, Hourglass, Copy, ArrowDownToLine, ArrowUpFromLine } from 'lucide-react';
import { hubCall, haptic } from '../lib/hub';
import { toast, celebrate } from '../components/ui.jsx';
import { sfx } from '../lib/sound.js';

const fmt = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const DARK = 'rounded-3xl border border-emerald-500/20 bg-[#07110B] text-emerald-50';
const CHIPS = [10, 50, 100, 500, 1000];
const HEX = { red: '#F43F5E', green: '#22C55E', violet: '#A855F7' };
const colorsOf = (n) => (n === 0 ? ['red', 'violet'] : n === 5 ? ['green', 'violet'] : n % 2 === 0 ? ['red'] : ['green']);
const LABEL = { red: 'Red', green: 'Green', violet: 'Violet', big: 'Big', small: 'Small', head: 'Head', tail: 'Tail', plane: 'Aviator' };

/* ───────── hooks ───────── */
function useTick(ms = 250) {
  const [, set] = useState(0);
  useEffect(() => { const t = setInterval(() => set((x) => x + 1), ms); return () => clearInterval(t); }, [ms]);
}

function nextDelay(game, j, nowMs) {
  if (game === 'coinflip') return null;                 // no polling; pulled after each flip
  const r = j?.round;
  if (!r) return 4000;
  if (game === 'aviator') {
    if (r.crash_point !== undefined) return 1000;       // crashed → wait for the next round
    const takeoff = Date.parse(r.takeoff_at);
    if (nowMs < takeoff) return Math.min(1500, Math.max(300, takeoff - nowMs + 150));
    return 450;                                         // flying
  }
  return Math.min(5000, Math.max(700, Date.parse(r.ends_at) - nowMs + 700)); // right after the round ends
}

function useGame(game, mode = 'demo') {
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  const off = useRef(0);
  const timer = useRef();
  const now = useCallback(() => Date.now() + off.current, []);
  const pull = useCallback(async () => {
    try {
      const j = await hubCall('game_state', { game, mode });
      off.current = Date.parse(j.server_time) - Date.now();
      setD(j); setErr(null);
      return j;
    } catch (e) { setErr(e.message); return null; }
  }, [game, mode]);
  useEffect(() => {
    let stop = false;
    const loop = async () => {
      const j = await pull();
      if (stop) return;
      const wait = nextDelay(game, j, now());
      if (wait != null) timer.current = setTimeout(loop, j ? wait : 4000);
    };
    loop();
    return () => { stop = true; clearTimeout(timer.current); };
  }, [game, pull, now]);
  return { d, err, pull, now };
}

/** Celebrates a pending → won transition exactly once (auto cash-outs, round wins). */
function useWinAnnouncer(d, onBalance) {
  const seen = useRef(null);
  useEffect(() => {
    if (!d) return;
    onBalance?.(d.wallet);
    const rows = d.my_recent || d.mine || [];
    const prev = seen.current;
    if (prev) {
      for (const b of rows) {
        if (prev.get(b.id) === 'pending' && b.status === 'won' && b.payout > 0) {
          celebrate({ title: 'You won!', value: '+' + fmt(b.payout), sub: `${LABEL[b.game === 'aviator' ? 'plane' : b.choice]}${b.cashout_mult ? ` · ${Number(b.cashout_mult).toFixed(2)}x` : ''}` });
          sfx.coin?.();
        }
      }
    }
    seen.current = new Map(rows.map((b) => [b.id, b.status]));
  }, [d, onBalance]);
}

/* ───────── shared UI ───────── */
function Loading({ err, retry }) {
  return err ? (
    <div className={`${DARK} p-6 text-center space-y-3`}>
      <p className="text-sm font-bold">Couldn't load the game</p>
      <p className="text-[12px] text-emerald-200/70">{err}</p>
      <button onClick={retry} className="px-4 py-2 rounded-xl bg-emerald-500 text-[#050A07] text-[12px] font-extrabold active:scale-95 transition">Retry</button>
    </div>
  ) : (
    <div className="space-y-3 animate-pulse"><div className="h-56 rounded-3xl bg-emerald-950/60" /><div className="h-28 rounded-3xl bg-emerald-950/60" /></div>
  );
}

function StakePicker({ stake, setStake, limits, balance, mode = 'demo' }) {
  const chips = mode === 'real' ? [0.5, 1, 2, 5, 10] : CHIPS;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-semibold text-emerald-200/70">Bet amount</p>
        <div className="flex items-center gap-2">
          <button onClick={() => setStake(Math.max(limits.min, Number((stake / 2).toFixed(2))))} className="px-2 py-0.5 rounded-md bg-white/5 text-[10px] font-bold text-emerald-200">½</button>
          <button onClick={() => setStake(Math.min(limits.max, Number((stake * 2).toFixed(2))))} className="px-2 py-0.5 rounded-md bg-white/5 text-[10px] font-bold text-emerald-200">2x</button>
          <button onClick={() => setStake(Math.min(limits.max, mode === 'real' ? Number((balance || 0).toFixed(2)) : Math.floor(balance || 0)) || limits.min)} className="text-[10.5px] font-bold text-lime-300 active:scale-95">Max</button>
        </div>
      </div>
      <div className="flex gap-1.5">
        {chips.map((c) => (
          <button key={c} onClick={() => { haptic('light'); setStake(c); }}
            className={`flex-1 py-2 rounded-xl text-[12px] font-bold border transition active:scale-95 ${stake === c ? 'bg-emerald-500 text-[#050A07] border-emerald-300' : 'bg-white/[0.04] border-white/10 text-emerald-100'}`}>{mode === 'real' ? '$' + c : (c >= 1000 ? c / 1000 + 'k' : c)}</button>
        ))}
      </div>
      <input inputMode="numeric" value={stake || ''} onChange={(e) => setStake(Math.min(limits.max, Math.floor(Number(e.target.value.replace(/\D/g, '')) || 0)))}
        placeholder={`${limits.min}–${limits.max}`}
        className="w-full rounded-xl bg-black/40 border border-white/10 px-3.5 py-2.5 text-sm num text-white outline-none focus:border-emerald-400" />
    </div>
  );
}

function Ball({ n, game, size = 30 }) {
  const st = { width: size, height: size };
  if (game === 'bigsmall') {
    return <span style={st} className={`rounded-full grid place-items-center text-[12px] font-black text-[#050A07] ${n >= 5 ? 'bg-amber-400' : 'bg-sky-400'}`}>{n}</span>;
  }
  const cs = colorsOf(n);
  const bg = cs.length === 1 ? HEX[cs[0]] : `linear-gradient(135deg, ${HEX[cs[0]]} 50%, ${HEX[cs[1]]} 50%)`;
  return <span style={{ ...st, background: bg }} className="rounded-full grid place-items-center text-[12px] font-black text-white shadow">{n}</span>;
}

function NetBanner({ d, game }) {
  const last = d.history?.[0];
  if (!last) return null;
  const mine = (d.my_recent || []).filter((b) => b.round_period === last.period);
  const net = mine.reduce((s, b) => s + Number(b.payout) - Number(b.stake), 0);
  return (
    <div className="rounded-2xl bg-white/[0.04] border border-white/10 px-3.5 py-2.5 flex items-center gap-3">
      <Ball n={last.number} game={game} size={34} />
      <div className="flex-1 min-w-0">
        <p className="text-[12px] font-bold">Round #{last.period}: {game === 'color' ? colorsOf(last.number).map((c) => LABEL[c]).join(' + ') : last.number >= 5 ? 'Big' : 'Small'}</p>
        <p className="text-[10.5px] text-emerald-200/60 truncate">Seed revealed · {String(last.seed).slice(0, 12)}…</p>
      </div>
      {mine.length > 0 && <span className={`num text-[13px] font-black ${net >= 0 ? 'text-lime-300' : 'text-rose-300'}`}>{net >= 0 ? '+' : ''}{fmt(net)}</span>}
    </div>
  );
}

/* ───────── Color Prediction + Big/Small ───────── */
const ROUND_CHOICES = {
  color: [
    ['red', 'Red', '2x', '50%', 'from-rose-500 to-red-600'],
    ['green', 'Green', '2x', '50%', 'from-emerald-400 to-green-600'],
    ['violet', 'Violet', '4.5x', '20%', 'from-fuchsia-500 to-violet-600'],
  ],
  bigsmall: [
    ['small', 'Small', '1.95x', '0–4 · 50%', 'from-sky-400 to-blue-600'],
    ['big', 'Big', '1.95x', '5–9 · 50%', 'from-amber-400 to-orange-600'],
  ],
};

function RoundGame({ game, mode, onBalance }) {
  const { d, err, pull, now } = useGame(game, mode);
  const [stake, setStake] = useState(mode === 'real' ? 1 : 50);
  const [busy, setBusy] = useState(false);
  useTick(1000);
  useWinAnnouncer(d, onBalance);
  if (!d) return <Loading err={err} retry={pull} />;

  const r = d.round, n = now();
  const msLeft = Math.max(0, Date.parse(r.ends_at) - n);
  const open = Date.parse(r.bet_closes_at) - n > 0;
  const secs = Math.ceil(msLeft / 1000);
  const R = 44, C = 2 * Math.PI * R, frac = Math.min(1, msLeft / (d.limits.round_sec * 1000));
  const staked = (c) => d.mine.filter((b) => b.choice === c).reduce((s, b) => s + Number(b.stake), 0);

  const place = async (choice) => {
    if (busy || !open) return;
    if (stake < d.limits.min) return toast('warn', 'Bet too small', `Minimum bet is ${d.limits.min}`);
    const curBal = mode === 'real' ? d.wallet.usdt : d.wallet.balance;
    if (stake > curBal) return toast('warn', 'Not enough Play Coins', 'Claim your free daily coins or lower the bet');
    haptic('medium'); setBusy(true);
    try { await hubCall('game_bet', { game, mode, period: r.period, choice, stake }); haptic('light'); await pull(); }
    catch (e) { toast('error', 'Bet not placed', e.message); await pull(); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-3.5">
      <div className={`${DARK} p-4 space-y-4`}>
        <div className="flex items-center gap-4">
          <div className="relative w-[104px] h-[104px] shrink-0">
            <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
              <circle cx="50" cy="50" r={R} fill="none" stroke="#0E2A1B" strokeWidth="7" />
              <circle cx="50" cy="50" r={R} fill="none" strokeWidth="7" strokeLinecap="round" stroke={open ? '#34D399' : '#FBBF24'}
                strokeDasharray={`${C * frac} ${C}`} style={{ transition: 'stroke-dasharray .3s linear' }} />
            </svg>
            <div className="absolute inset-0 grid place-items-center text-center">
              <div><p className="num text-[30px] font-black leading-none">{msLeft > 0 ? secs : '…'}</p><p className="text-[9px] text-emerald-200/60 mt-0.5">{msLeft > 0 ? 'seconds' : 'revealing'}</p></div>
            </div>
          </div>
          <div className="flex-1 min-w-0 space-y-1.5">
            <p className="text-[11px] font-semibold text-emerald-200/70">Round #{r.period}</p>
            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black border ${open ? 'bg-emerald-500/15 border-emerald-400/40 text-lime-300' : 'bg-amber-400/10 border-amber-300/40 text-amber-300'}`}>
              {open ? 'Betting open' : msLeft > 0 ? 'Locked' : 'Result…'}
            </span>
            <p className="text-[10px] text-emerald-200/50 num truncate">hash {r.seed_hash.slice(0, 14)}…</p>
          </div>
        </div>

        <div className={`grid gap-2.5 ${game === 'color' ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {ROUND_CHOICES[game].map(([k, name, mult, sub, grad]) => (
            <button key={k} disabled={!open || busy} onClick={() => place(k)}
              className={`relative rounded-2xl py-4 px-2 bg-gradient-to-br ${grad} text-white text-center transition active:scale-95 disabled:opacity-45 disabled:active:scale-100 shadow-lg`}>
              <p className="text-[15px] font-black leading-none">{name}</p>
              <p className="num text-[18px] font-black mt-1.5 leading-none">{mult}</p>
              <p className="text-[10px] font-semibold opacity-85 mt-1">{sub}</p>
              {staked(k) > 0 && <span className="absolute -top-2 -right-1.5 num text-[10px] font-black px-1.5 py-0.5 rounded-full bg-white text-[#050A07]">{fmt(staked(k))}</span>}
            </button>
          ))}
        </div>

        <StakePicker stake={stake} setStake={setStake} limits={d.limits} balance={mode === 'real' ? d.wallet.usdt : d.wallet.balance} mode={mode} />
      </div>

      <NetBanner d={d} game={game} />

      {d.history.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {d.history.map((h) => <Ball key={h.period} n={h.number} game={game} />)}
        </div>
      )}
    </div>
  );
}

/* ───────── Aviator ───────── */
function Scene({ mult, crashed, flying }) {
  const W = 320, H = 190, x0 = 22, y0 = 166;
  const p = Math.min(1, Math.log(Math.max(mult, 1)) / Math.log(10)); // top-right at 10x
  const pt = (q) => [x0 + (W - 62) * q, y0 - (H - 74) * Math.pow(q, 0.8)];
  const pts = Array.from({ length: 29 }, (_, i) => pt((p * i) / 28));
  const line = 'M' + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L');
  const [x, y] = pts[28], [px, py] = pts[27];
  const ang = Math.atan2(y - py, x - px) * (180 / Math.PI);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full">
      <defs>
        <linearGradient id="av-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={crashed ? '#F43F5E' : '#34D399'} stopOpacity=".35" /><stop offset="1" stopColor="#34D399" stopOpacity="0" /></linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((q) => <line key={q} x1="0" x2={W} y1={H * q} y2={H * q} stroke="#10B981" strokeOpacity=".08" />)}
      <path d={`${line} L${x.toFixed(1)},${y0} L${x0},${y0} Z`} fill="url(#av-fill)" />
      <path d={line} fill="none" stroke={crashed ? '#F43F5E' : '#A3E635'} strokeWidth="3" strokeLinecap="round" />
      {crashed ? (
        <g transform={`translate(${x},${y})`}>
          <circle r="16" fill="#F43F5E" opacity=".25" className="animate-ping" style={{ transformOrigin: 'center', transformBox: 'fill-box' }} />
          <circle r="7" fill="#F43F5E" />
        </g>
      ) : (
        <g transform={`translate(${x},${y}) rotate(${flying ? ang : -8})`}>
          <path d="M14 0 L-8 -5 L-5 0 L-8 5 Z" fill="#BEF264" />
          <path d="M2 0 L-6 -13 L-3 -13 L6 -2 Z M2 0 L-6 13 L-3 13 L6 2 Z" fill="#34D399" />
        </g>
      )}
    </svg>
  );
}

function Aviator({ mode, onBalance }) {
  const { d, err, pull, now } = useGame('aviator', mode);
  const [stake, setStake] = useState(mode === 'real' ? 1 : 50);
  const [auto, setAuto] = useState('');
  const [busy, setBusy] = useState(false);
  const [mult, setMult] = useState(1);
  const dref = useRef(null);
  dref.current = d;
  useTick(250);
  useWinAnnouncer(d, onBalance);

  useEffect(() => {
    let raf;
    const loop = () => {
      const r = dref.current?.round;
      if (r) {
        if (r.crash_point !== undefined) setMult(r.crash_point);
        else {
          const t = (now() - Date.parse(r.takeoff_at)) / 1000;
          setMult(t > 0 ? Math.floor(Math.exp(r.k * t) * 100) / 100 : 1);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [now]);

  if (!d) return <Loading err={err} retry={pull} />;
  const r = d.round, n = now();
  const crashed = r.crash_point !== undefined;
  const takeoff = Date.parse(r.takeoff_at);
  const flying = !crashed && n >= takeoff, waiting = !crashed && n < takeoff;
  const pending = d.mine.find((b) => b.status === 'pending');
  const settled = d.mine[d.mine.length - 1];
  const nextIn = crashed ? Math.max(0, Math.ceil((Date.parse(r.next_start_at) - n) / 1000)) : 0;

  const place = async () => {
    if (busy || !waiting) return;
    if (stake < d.limits.min) return toast('warn', 'Bet too small', `Minimum bet is ${d.limits.min}`);
    const curBal = mode === 'real' ? d.wallet.usdt : d.wallet.balance;
    if (stake > curBal) return toast('warn', 'Not enough Play Coins', 'Claim your free daily coins or lower the bet');
    haptic('medium'); setBusy(true);
    try { await hubCall('game_bet', { game: 'aviator', mode, period: r.period, stake, auto_cashout: auto || undefined }); await pull(); }
    catch (e) { toast('error', 'Bet not placed', e.message); await pull(); }
    finally { setBusy(false); }
  };
  const cashout = async () => {
    if (busy || !pending) return;
    haptic('heavy'); setBusy(true);
    try {
      const j = await hubCall('game_cashout', { bet_id: pending.id });
      if (!j.cashed) toast('warn', 'Too late', 'The plane crashed before your cash-out');
      await pull();
    } catch (e) { toast('error', 'Cash-out failed', e.message); await pull(); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-3.5">
      <div className={`${DARK} overflow-hidden`}>
        <div className="relative h-[210px]" style={{ backgroundImage: 'radial-gradient(circle at 50% 100%, rgba(16,185,129,.18), transparent 70%)' }}>
          <Scene mult={mult} crashed={crashed} flying={flying} />
          <div className="absolute inset-0 grid place-items-center pointer-events-none">
            <div className="text-center">
              <p className={`num text-[46px] font-black leading-none ${crashed ? 'text-rose-400' : flying ? 'text-lime-300' : 'text-emerald-200/70'}`}>{mult.toFixed(2)}x</p>
              <p className="text-[12px] font-bold mt-1.5 text-emerald-100/80">
                {crashed ? `Crashed · next round in ${nextIn}s` : waiting ? `Takeoff in ${Math.max(0, Math.ceil((takeoff - n) / 1000))}s` : 'Flying…'}
              </p>
            </div>
          </div>
        </div>

        <div className="p-4 space-y-3">
          {waiting && !pending && (
            <>
              <StakePicker stake={stake} setStake={setStake} limits={d.limits} balance={mode === 'real' ? d.wallet.usdt : d.wallet.balance} mode={mode} />
              <input inputMode="decimal" value={auto} onChange={(e) => setAuto(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="Auto cash-out (optional), e.g. 2.00"
                className="w-full rounded-xl bg-black/40 border border-white/10 px-3.5 py-2.5 text-sm num text-white outline-none focus:border-emerald-400" />
              <button disabled={busy} onClick={place} className="w-full rounded-2xl py-3.5 text-[15px] font-black bg-gradient-to-r from-emerald-400 to-lime-300 text-[#050A07] transition active:scale-95 disabled:opacity-50">Place bet · {fmt(stake)}</button>
            </>
          )}
          {waiting && pending && (
            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/30 py-3 text-center text-[13px] font-bold text-lime-300">
              Bet placed · {fmt(pending.stake)}{pending.auto_cashout ? ` · auto @ ${Number(pending.auto_cashout).toFixed(2)}x` : ''}
            </div>
          )}
          {flying && pending && (
            <button disabled={busy} onClick={cashout} className="w-full rounded-2xl py-4 text-[17px] font-black bg-gradient-to-r from-amber-300 to-orange-400 text-[#050A07] shadow-[0_0_28px_rgba(251,191,36,.45)] transition active:scale-95 disabled:opacity-60 animate-pulse">
              Cash out · {fmt(Math.floor(pending.stake * mult * 100) / 100)}
            </button>
          )}
          {flying && !pending && <p className="text-center text-[12.5px] text-emerald-200/70 py-1">Round in progress — you can bet on the next one.</p>}
          {crashed && (
            <div className={`rounded-2xl py-3 text-center text-[13px] font-bold border ${settled?.status === 'won' ? 'bg-lime-400/10 border-lime-300/40 text-lime-300' : 'bg-white/[0.04] border-white/10 text-emerald-100/80'}`}>
              {!settled ? `Crashed at ${r.crash_point.toFixed(2)}x` : settled.status === 'won' ? `Cashed out @ ${Number(settled.cashout_mult).toFixed(2)}x · +${fmt(settled.payout)}` : `Crashed at ${r.crash_point.toFixed(2)}x · −${fmt(settled.stake)}`}
            </div>
          )}
        </div>
      </div>

      {d.history.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {d.history.map((h) => (
            <span key={h.period} className={`num shrink-0 px-2.5 py-1 rounded-full text-[12px] font-black border ${h.crash >= 2 ? 'bg-lime-400/10 border-lime-300/40 text-lime-300' : h.crash >= 1.2 ? 'bg-amber-400/10 border-amber-300/40 text-amber-300' : 'bg-rose-500/10 border-rose-400/40 text-rose-300'}`}>{h.crash.toFixed(2)}x</span>
          ))}
        </div>
      )}
    </div>
  );
}

/* ───────── Coin Flip ───────── */
function CoinFlip({ mode, onBalance }) {
  const { d, err, pull } = useGame('coinflip', mode);
  const [stake, setStake] = useState(mode === 'real' ? 1 : 50);
  const [rot, setRot] = useState(0);
  const [flipping, setFlipping] = useState(false);
  const [res, setRes] = useState(null);
  useEffect(() => { if (d) onBalance?.(d.wallet); }, [d, onBalance]);
  if (!d) return <Loading err={err} retry={pull} />;

  const flip = async (choice) => {
    if (flipping) return;
    if (stake < d.limits.min) return toast('warn', 'Bet too small', `Minimum bet is ${d.limits.min}`);
    const curBal = mode === 'real' ? d.wallet.usdt : d.wallet.balance;
    if (stake > curBal) return toast('warn', 'Not enough Play Coins', 'Claim your free daily coins or lower the bet');
    haptic('medium'); setFlipping(true); setRes(null);
    try {
      const j = await hubCall('game_flip', { mode, choice, stake });
      setRot(Math.ceil(rot / 360) * 360 + 360 * 5 + (j.flip === 'tail' ? 180 : 0));
      setTimeout(async () => {
        setRes({ ...j, choice });
        await pull();
        if (j.win) { celebrate({ title: 'You won!', value: '+' + fmt(j.payout), sub: `Coin Flip · ${LABEL[j.flip]}` }); sfx.coin?.(); }
        setFlipping(false);
      }, 1600);
    } catch (e) { toast('error', 'Flip failed', e.message); setFlipping(false); }
  };

  const face = 'absolute inset-0 rounded-full grid place-items-center text-[44px] font-black border-4';
  return (
    <div className="space-y-3.5">
      <div className={`${DARK} p-5 space-y-5`}>
        <div className="mx-auto w-36 h-36" style={{ perspective: 800 }}>
          <div className="relative w-full h-full" style={{ transformStyle: 'preserve-3d', transform: `rotateY(${rot}deg)`, transition: 'transform 1.5s cubic-bezier(.2,.7,.2,1)' }}>
            <div className={`${face} bg-gradient-to-br from-amber-300 to-amber-500 border-amber-200 text-[#050A07]`} style={{ backfaceVisibility: 'hidden' }}>H</div>
            <div className={`${face} bg-gradient-to-br from-slate-200 to-slate-400 border-white text-[#050A07]`} style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>T</div>
          </div>
        </div>
        <p className={`text-center text-[14px] font-black min-h-[22px] ${res ? (res.win ? 'text-lime-300' : 'text-rose-300') : 'text-emerald-200/70'}`}>
          {flipping && !res ? 'Flipping…' : res ? (res.win ? `${LABEL[res.flip]}! You won +${fmt(res.payout)}` : `${LABEL[res.flip]} — you lost ${fmt(stake)}`) : 'Pick a side to flip'}
        </p>
        <StakePicker stake={stake} setStake={setStake} limits={d.limits} balance={mode === 'real' ? d.wallet.usdt : d.wallet.balance} mode={mode} />
        <div className="grid grid-cols-2 gap-2.5">
          {[['head', 'Head', 'from-amber-300 to-amber-500'], ['tail', 'Tail', 'from-slate-200 to-slate-400']].map(([k, name, g]) => (
            <button key={k} disabled={flipping} onClick={() => flip(k)} className={`rounded-2xl py-4 bg-gradient-to-br ${g} text-[#050A07] font-black transition active:scale-95 disabled:opacity-50`}>
              <span className="block text-[16px]">{name}</span><span className="num text-[12px] font-bold opacity-80">1.95x · 50%</span>
            </button>
          ))}
        </div>
      </div>
      {d.mine.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {d.mine.map((b) => (
            <span key={b.id} className={`shrink-0 w-8 h-8 rounded-full grid place-items-center text-[12px] font-black ${b.status === 'won' ? 'bg-lime-400 text-[#050A07]' : 'bg-rose-500/80 text-white'}`}>{b.result?.flip === 'tail' ? 'T' : 'H'}</span>
          ))}
        </div>
      )}
    </div>
  );
}

/* ───────── Fair play sheet ───────── */
function FairSheet({ onClose }) {
  const rows = [
    ['Color · Red / Green', '2x', '50% each'], ['Color · Violet (0 or 5)', '4.5x', '20%'],
    ['Big (5–9) / Small (0–4)', '1.95x', '50% each'], ['Coin Flip', '1.95x', '50%'],
    ['Aviator', 'you choose', '97% return at any cash-out'],
  ];
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-md mx-auto rounded-t-3xl bg-[#0B1A12] border-t border-emerald-500/30 p-5 pb-8 space-y-4 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <p className="text-[16px] font-extrabold flex items-center gap-2"><ShieldCheck size={18} className="text-lime-300" />Fair play</p>
          <button onClick={onClose} aria-label="Close" className="w-8 h-8 rounded-full bg-white/5 grid place-items-center active:scale-90"><X size={15} /></button>
        </div>
        <p className="text-[12.5px] text-emerald-100/80 leading-relaxed"><b className="text-amber-300">Play Coins are for fun only.</b> They have no cash value and can't be withdrawn or converted into HNR, USDT or anything else. You get free coins every day.</p>
        <div className="rounded-2xl border border-white/10 divide-y divide-white/5 overflow-hidden">
          {rows.map(([g, m, c]) => (
            <div key={g} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[12px]"><span className="font-semibold">{g}</span><span className="text-right"><b className="num text-lime-300">{m}</b><span className="block text-[10.5px] text-emerald-200/60">{c}</span></span></div>
          ))}
        </div>
        <div className="space-y-2 text-[12px] text-emerald-100/75 leading-relaxed">
          <p><b className="text-white">Results never depend on the bets.</b> Before each round opens, the server creates a secret random seed and shows you its SHA-256 hash. When the round ends the seed is revealed.</p>
          <p>Color and Big/Small number = first 8 hex digits of <span className="num text-emerald-200">sha256(seed:game)</span>, mod 10. Aviator uses the standard crash curve with a 3% edge. Coin Flip uses a secure random 50/50.</p>
          <p>Bet limits: 10–5,000 Play Coins per bet.</p>
        </div>
      </div>
    </div>
  );
}

/* ───────── Page ───────── */
const TILES = [['color', 'Color', Palette], ['aviator', 'Aviator', Plane], ['bigsmall', 'Big/Small', Dices], ['coinflip', 'Coin Flip', Coins]];


function UsdtModal({ type, wallet, onClose, onDone }) {
  const [amt, setAmt] = useState('');
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      if (type === 'deposit') {
        await hubCall('game_deposit_submit', { amount_usdt: Number(amt), tx_hash: ref });
        toast('success', 'Deposit submitted!', 'Admin will verify & credit your USDT shortly.');
      } else {
        await hubCall('game_withdraw_request', { amount_usdt: Number(amt), bep20_address: ref });
        toast('success', 'Withdraw requested!', 'USDT will be sent to your BEP-20 wallet.');
      }
      onDone?.();
      onClose();
    } catch (e) { toast('error', 'Failed', e.message); }
    finally { setBusy(false); }
  };
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80" onClick={onClose}>
      <div className="w-full max-w-sm rounded-3xl bg-[#0B1A12] border border-emerald-500/30 p-5 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <p className="text-[16px] font-extrabold">{type === 'deposit' ? 'Deposit USDT (BEP-20)' : 'Withdraw USDT (BEP-20)'}</p>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/5 grid place-items-center"><X size={15} /></button>
        </div>
        {type === 'deposit' && (
          <div className="rounded-2xl bg-black/40 border border-emerald-500/25 p-3 space-y-1.5">
            <p className="text-[10.5px] font-bold text-emerald-300/75 uppercase">Send BEP-20 USDT to this address</p>
            <div className="flex items-center gap-2">
              <p className="num text-[11.5px] text-white break-all flex-1">{wallet?.deposit_address || 'Set deposit_address in Admin'}</p>
              <button onClick={() => { navigator.clipboard?.writeText(wallet?.deposit_address || ''); toast('success', 'Copied!'); }} className="px-2.5 py-1.5 rounded-lg bg-emerald-500 text-[#050A07] text-[11px] font-black shrink-0 inline-flex items-center gap-1"><Copy size={12}/>Copy</button>
            </div>
          </div>
        )}
        <input inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} placeholder={type === 'deposit' ? 'Amount in USDT (min $1)' : 'Amount in USDT (min $2)'} className="input num" />
        <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder={type === 'deposit' ? 'Paste BEP-20 Transaction Hash (TxHash)' : 'Your BEP-20 USDT Address (0x...)'} className="input num" />
        <button disabled={busy} onClick={submit} className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-400 to-lime-300 text-[#050A07] font-black text-sm active:scale-95 disabled:opacity-50">
          {busy ? 'Processing…' : type === 'deposit' ? 'Submit Deposit' : 'Confirm Withdraw'}
        </button>
      </div>
    </div>
  );
}

export default function Games() {
  const [mode, setMode] = useState(() => localStorage.getItem('hnr_game_mode') || 'demo');
  const [modal, setModal] = useState(null);
  const [game, setGame] = useState(() => localStorage.getItem('hnr_game') || 'color');
  const [wallet, setWallet] = useState(null);
  const [fair, setFair] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const onBalance = useCallback((w) => w && setWallet(w), []);

  const pick = (g) => { haptic('light'); setGame(g); localStorage.setItem('hnr_game', g); };
  const claim = async () => {
    if (claiming) return;
    setClaiming(true);
    try {
      const j = await hubCall('game_claim_daily');
      setWallet((w) => ({ ...w, balance: j.balance, can_claim: false }));
      celebrate({ title: 'Free coins!', value: '+' + fmt(j.claimed), sub: 'Come back tomorrow for more' });
      sfx.coin?.();
    } catch (e) { toast('warn', 'Daily coins', e.message); }
    finally { setClaiming(false); }
  };

  return (
    <div className="p-4 space-y-3.5">
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#07110B] border border-emerald-500/20">
        <button onClick={() => { setMode('demo'); localStorage.setItem('hnr_game_mode', 'demo'); }} className={`py-2 rounded-xl text-xs font-black transition ${mode === 'demo' ? 'bg-gradient-to-r from-fuchsia-400 to-violet-500 text-white shadow' : 'text-emerald-200/60'}`}>Demo Coins</button>
        <button onClick={() => { setMode('real'); localStorage.setItem('hnr_game_mode', 'real'); }} className={`py-2 rounded-xl text-xs font-black transition ${mode === 'real' ? 'bg-gradient-to-r from-emerald-400 to-lime-300 text-[#050A07] shadow' : 'text-emerald-200/60'}`}>Real USDT ($)</button>
      </div>
      <div className={`${DARK} p-4 space-y-3`} style={{ backgroundImage: 'radial-gradient(circle at 0% 0%, rgba(168,85,247,.2), transparent 55%)' }}>
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-fuchsia-400 to-violet-500 grid place-items-center shrink-0"><Coins size={22} className="text-white" /></span>
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-semibold text-emerald-200/70">{mode === 'real' ? 'Real USDT Balance' : 'Demo Coins'}</p>
            <p className="num text-[24px] font-black leading-none mt-0.5">{wallet ? (mode === 'real' ? '$' + Number(wallet.usdt || 0).toFixed(2) : fmt(wallet.balance)) : '—'}</p>
          </div>
          {mode !== 'real' && (wallet?.can_claim ? (
            <button onClick={claim} disabled={claiming} className="px-3.5 py-2.5 rounded-xl text-[12px] font-black bg-gradient-to-r from-amber-300 to-lime-300 text-[#050A07] inline-flex items-center gap-1.5 transition active:scale-95 animate-pulse disabled:opacity-60">
              <Gift size={14} />Free {fmt(wallet.daily_coins)}
            </button>
          ) : wallet ? (
            <span className="text-[10.5px] text-emerald-200/60 inline-flex items-center gap-1"><Hourglass size={11} />Tomorrow</span>
          ) : null)}
          <button onClick={() => setFair(true)} aria-label="Fair play info" className="w-8 h-8 rounded-full bg-white/5 border border-white/10 grid place-items-center text-emerald-200 active:scale-90 shrink-0"><Info size={15} /></button>
        </div>
        {mode === 'real' && (
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setModal('deposit')} className="py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-lime-300 text-[#050A07] text-xs font-black inline-flex items-center justify-center gap-1.5 active:scale-95 transition">
              <ArrowDownToLine size={14} />Deposit USDT
            </button>
            <button onClick={() => setModal('withdraw')} className="py-2.5 rounded-xl bg-white/10 border border-white/15 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 active:scale-95 transition">
              <ArrowUpFromLine size={14} />Withdraw USDT
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-4 gap-2">
        {TILES.map(([k, label, I]) => (
          <button key={k} onClick={() => pick(k)}
            className={`rounded-2xl py-3 flex flex-col items-center gap-1.5 border text-[11px] font-bold transition active:scale-95 ${game === k ? 'bg-gradient-to-br from-emerald-500 to-lime-400 text-[#050A07] border-lime-200 shadow-[0_0_18px_rgba(52,211,153,.4)]' : 'bg-[#07110B] border-emerald-500/20 text-emerald-100/80'}`}>
            <I size={20} />{label}
          </button>
        ))}
      </div>

      {(game === 'color' || game === 'bigsmall') && <RoundGame key={game + mode} game={game} mode={mode} onBalance={onBalance} />}
      {game === 'aviator' && <Aviator key={'aviator' + mode} mode={mode} onBalance={onBalance} />}
      {game === 'coinflip' && <CoinFlip key={'coinflip' + mode} mode={mode} onBalance={onBalance} />}

      <p className="text-[10.5px] text-center text-emerald-300/50 px-3 leading-relaxed">Play Coins are for entertainment only — no cash value, no withdrawals. Tap <b>i</b> for odds and how fairness works.</p>
      {fair && <FairSheet onClose={() => setFair(false)} />}
      {modal && <UsdtModal type={modal} wallet={wallet} onClose={() => setModal(null)} onDone={() => setMode((m) => m)} />}
    </div>
  );
}

/* Small balance card for the Wallet tab. */
export function PlayCoinsCard({ go }) {
  const [w, setW] = useState(null);
  useEffect(() => { hubCall('game_state', { game: 'coinflip' }).then((j) => setW(j.wallet)).catch(() => {}); }, []);
  return (
    <div className="px-4 pt-4">
      <div className={`${DARK} p-4 flex items-center gap-3`}>
        <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-fuchsia-400 to-violet-500 grid place-items-center shrink-0"><Coins size={20} className="text-white" /></span>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-semibold text-emerald-200/70">Play Coins · for fun, no cash value</p>
          <p className="num text-[20px] font-black leading-none mt-0.5">{w ? fmt(w.balance) : '—'}</p>
        </div>
        <button onClick={() => go?.('Games')} className="px-3.5 py-2 rounded-xl text-[12px] font-black bg-emerald-500 text-[#050A07] inline-flex items-center gap-1 transition active:scale-95">Play<ArrowRight size={13} /></button>
      </div>
    </div>
  );
}
