/* CampaignView — "₹500 Mega Offer Campaign" screen for Cash Mode.
   Self-contained: it only talks to /api/offer-hub (action: get_campaign) and
   hands control back to Earn.jsx through onStartMega(). Never touches Cash Mode state. */
import { useCallback, useEffect, useState } from 'react';
import { Trophy, Clock, RefreshCw, Crown, ArrowRight, CheckCircle2, Hourglass, Users } from 'lucide-react';

const MEDALS = ['🥇', '🥈', '🥉', '4th', '5th'];
const POLL_MS = 60_000;

function Countdown({ target, offset }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.floor((target - (now + offset)) / 1000));
  const parts = [['Days', Math.floor(s / 86400)], ['Hrs', Math.floor((s % 86400) / 3600)], ['Min', Math.floor((s % 3600) / 60)], ['Sec', s % 60]];
  return (
    <div className="grid grid-cols-4 gap-2">
      {parts.map(([l, v]) => (
        <div key={l} className="rounded-xl bg-black/55 border border-amber-400/25 py-2.5 text-center">
          <p className="num text-[22px] font-black text-white leading-none">{String(v).padStart(2, '0')}</p>
          <p className="text-[9px] font-bold uppercase tracking-wider text-amber-300/70 mt-1.5">{l}</p>
        </div>
      ))}
    </div>
  );
}

function Row({ r, prizeSpots }) {
  const inPrize = r.rank <= prizeSpots;
  return (
    <div className={`flex items-center gap-3 px-3.5 py-3 ${r.is_me ? 'bg-lime-400/10' : inPrize ? 'bg-amber-400/[0.06]' : ''}`}>
      <span className={`w-8 h-8 rounded-lg grid place-items-center text-[12px] font-black shrink-0 ${
        inPrize ? 'bg-gradient-to-br from-amber-300 to-amber-500 text-[#050A07]' : 'bg-white/5 text-emerald-300/80'}`}>
        {r.rank <= 3 ? MEDALS[r.rank - 1] : r.rank}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-bold text-white truncate">
          {r.name}{r.is_me && <span className="ml-1.5 text-[9px] font-black px-1.5 py-0.5 rounded bg-lime-400 text-[#050A07] align-middle">YOU</span>}
        </p>
        <p className="num text-[11px] text-emerald-300/70 mt-0.5">{r.approved} approved</p>
      </div>
      <div className="flex flex-col items-end gap-1">
        {r.prize != null && <span className="num text-[12px] font-black text-amber-300">₹{r.prize}</span>}
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
          r.qualified ? 'bg-emerald-500/15 border-emerald-400/40 text-lime-300' : 'bg-white/5 border-white/10 text-emerald-200/60'}`}>
          {r.qualified ? 'Qualified' : 'Pending'}
        </span>
      </div>
    </div>
  );
}

export default function CampaignView({ initData, onStartMega }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  const [spin, setSpin] = useState(false);
  const [offset, setOffset] = useState(0); // server clock − device clock

  const load = useCallback(async (quiet = false) => {
    if (quiet) setSpin(true);
    try {
      const r = await fetch('/api/offer-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'get_campaign', initData }),
      });
      const j = await r.json().catch(() => null);
      if (j?.ok) {
        setD(j); setErr(null);
        if (j.server_now) setOffset(new Date(j.server_now).getTime() - Date.now());
      } else setErr(j?.error || 'Could not load the campaign');
    } catch { setErr('Network error — check your connection'); }
    finally { setSpin(false); }
  }, [initData]);

  useEffect(() => {
    load();
    const t = setInterval(() => { if (!document.hidden) load(true); }, POLL_MS);
    return () => clearInterval(t);
  }, [load]);

  if (!d) {
    return err ? (
      <div className="rounded-2xl p-6 bg-[#091810] border-2 border-emerald-500/30 text-center space-y-3">
        <Trophy size={26} className="mx-auto text-amber-300/70" />
        <p className="text-sm font-bold text-white">Campaign unavailable</p>
        <p className="text-[12px] text-emerald-300/70">{err}</p>
        <button onClick={() => load(true)} className="px-4 py-2 rounded-xl bg-emerald-500 text-[#050A07] text-[12px] font-extrabold inline-flex items-center gap-1.5 active:scale-95 transition">
          <RefreshCw size={13} />Retry
        </button>
      </div>
    ) : (
      <div className="space-y-3.5 animate-pulse">
        <div className="h-52 rounded-2xl bg-emerald-950/60" /><div className="h-32 rounded-2xl bg-emerald-950/60" /><div className="h-72 rounded-2xl bg-emerald-950/60" />
      </div>
    );
  }

  const { campaign: c, me, top, participants } = d;
  const prizes = c.prizes || [];
  const total = prizes.reduce((s, p) => s + Number(p), 0);
  const live = c.status === 'live', upcoming = c.status === 'upcoming', ended = c.status === 'ended';
  const pct = Math.min(100, (me.approved / c.min_offers) * 100);
  const inTop = top.some((r) => r.is_me);

  return (
    <div className="space-y-3.5">
      {/* 1 · Header: pool, countdown, prize split */}
      <div className="relative overflow-hidden rounded-2xl p-4 border-2 border-amber-400/45 space-y-3.5 shadow-[0_0_30px_rgba(251,191,36,0.16)]"
        style={{ backgroundImage: 'radial-gradient(circle at 50% 0%, rgba(251,191,36,.22), transparent 62%), linear-gradient(160deg,#171205,#07110B 60%)' }}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-300/40 text-[10px] font-black uppercase tracking-wider text-amber-300">
              <Trophy size={11} />7-day campaign
            </span>
            <p className="font-display text-[34px] leading-none font-black text-white mt-2.5">₹{total}<span className="text-base text-amber-300 font-bold"> prize pool</span></p>
            <p className="text-[11.5px] text-emerald-200/70 mt-1.5">Top 5 win · need {c.min_offers} approved Mega Offers</p>
          </div>
          <button onClick={() => load(true)} aria-label="Refresh" className="w-8 h-8 rounded-xl grid place-items-center bg-white/5 border border-white/10 text-emerald-300 active:scale-95">
            <RefreshCw size={13} className={spin ? 'animate-spin' : ''} />
          </button>
        </div>

        {ended ? (
          <div className="rounded-xl bg-black/50 border border-white/10 py-3 text-center text-[13px] font-bold text-amber-300">Campaign ended · final standings below</div>
        ) : (
          <div className="space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300/80 flex items-center gap-1"><Clock size={11} />{upcoming ? 'Starts in' : 'Ends in'}</p>
            <Countdown target={new Date(upcoming ? c.starts_at : c.ends_at).getTime()} offset={offset} />
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {prizes.map((p, i) => (
            <span key={i} className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black border ${
              i === 0 ? 'bg-amber-400 text-[#050A07] border-amber-200' : 'bg-white/5 text-amber-200 border-amber-300/30'}`}>
              {MEDALS[i] || `${i + 1}th`} <span className="num">₹{p}</span>
            </span>
          ))}
        </div>
      </div>

      {/* 2 · My progress */}
      <div className="rounded-2xl p-4 bg-[#091810] border-2 border-emerald-500/40 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-[13px] font-bold text-white flex items-center gap-1.5"><Crown size={14} className="text-lime-300" />Your progress</p>
          <span className="num text-[11px] font-black px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-lime-300">
            {me.rank ? `Rank #${me.rank}` : 'Unranked'}
          </span>
        </div>
        <div>
          <div className="flex items-end justify-between mb-1.5">
            <p className="num text-[22px] font-black text-white leading-none">{me.approved}<span className="text-sm text-emerald-300/60 font-bold"> / {c.min_offers} Mega Offers</span></p>
            <p className={`text-[11.5px] font-bold ${me.qualified ? 'text-lime-300' : 'text-emerald-200/75'}`}>
              {me.qualified ? <span className="inline-flex items-center gap-1"><CheckCircle2 size={13} />Qualified ✅</span> : `${me.needed} more to qualify`}
            </p>
          </div>
          <div className="h-2.5 rounded-full bg-emerald-950 overflow-hidden">
            <div className={`h-full rounded-full transition-all duration-700 ${me.qualified ? 'bg-gradient-to-r from-lime-300 to-amber-300' : 'bg-gradient-to-r from-emerald-500 to-lime-400'}`} style={{ width: `${pct}%` }} />
          </div>
        </div>
        {me.prize != null ? (
          <p className="text-[12px] font-bold text-amber-300 rounded-xl bg-amber-400/10 border border-amber-300/30 px-3 py-2">You're in a prize spot right now: ₹{me.prize}</p>
        ) : me.qualified ? (
          <p className="text-[12px] text-emerald-200/75">You're qualified — climb into the Top 5 to win a prize.</p>
        ) : null}
        {me.pending > 0 && (
          <p className="text-[11.5px] text-emerald-200/70 flex items-center gap-1.5"><Hourglass size={12} className="text-amber-300" />{me.pending} submitted offer{me.pending > 1 ? 's' : ''} waiting for review — counted once approved.</p>
        )}
      </div>

      {/* 3 · Top 10 */}
      <div className="rounded-2xl bg-[#091810] border-2 border-emerald-500/40 overflow-hidden">
        <div className="px-4 pt-4 pb-2.5 flex items-center justify-between">
          <p className="text-[14px] font-bold text-white flex items-center gap-1.5"><Trophy size={15} className="text-amber-300" />Live Top 10</p>
          <span className="num text-[11px] text-emerald-300/60 inline-flex items-center gap-1"><Users size={11} />{participants} competing</span>
        </div>
        {top.length === 0 ? (
          <p className="px-4 pb-6 pt-2 text-center text-[12.5px] text-emerald-200/70">No approved Mega Offers yet — be the first on the board.</p>
        ) : (
          <div className="divide-y divide-white/5">
            {top.map((r) => <Row key={r.rank} r={r} prizeSpots={prizes.length} />)}
            {me.rank && !inTop && (
              <>
                <p className="text-center text-emerald-500/50 text-xs py-0.5">• • •</p>
                <Row r={{ rank: me.rank, name: 'You', approved: me.approved, qualified: me.qualified, prize: me.prize, is_me: true }} prizeSpots={prizes.length} />
              </>
            )}
          </div>
        )}
      </div>

      {/* 4 · CTA */}
      {ended ? null : (
        <button onClick={onStartMega}
          className="w-full rounded-2xl py-4 flex items-center justify-center gap-2 text-[15px] font-black bg-gradient-to-r from-emerald-400 to-lime-300 text-[#050A07] shadow-[0_0_28px_rgba(132,204,22,0.35)] transition active:scale-95">
          Start Mega Offers <ArrowRight size={18} strokeWidth={2.6} />
        </button>
      )}
      <p className="text-[10.5px] text-center text-emerald-300/50 px-2 leading-relaxed">
        Only approved Mega Offers submitted during the campaign count. Ties go to whoever reached the count first. Prizes are confirmed after all submissions are reviewed.
      </p>
    </div>
  );
}
