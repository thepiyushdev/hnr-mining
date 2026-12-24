import { useEffect, useState, useCallback } from 'react';
import { Clock, Crown, RefreshCw, Sparkles, Trophy, CheckCircle2, Users } from 'lucide-react';

const END_MS = new Date('2026-12-27T19:00:00.000Z').getTime();

function useCountdown() {
  const [left, setLeft] = useState(() => Math.max(0, END_MS - Date.now()));
  useEffect(() => {
    const id = setInterval(() => setLeft(Math.max(0, END_MS - Date.now())), 1000);
    return () => clearInterval(id);
  }, []);
  const s = Math.floor(left / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return { expired: left <= 0, text: `${d}d : ${pad(h)}h : ${pad(m)}m : ${pad(sec)}s` };
}

export default function CampaignView({ onGoMega }) {
  const timer = useCountdown();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [spinning, setSpinning] = useState(false);

  const load = useCallback(async (manual = false) => {
    if (manual) setSpinning(true);
    try {
      const initData = window.Telegram?.WebApp?.initData || '';
      const r = await fetch('/api/offer-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData, action: 'bday_event_status' }),
      });
      const j = await r.json();
      if (j?.ok) setData(j);
    } catch {}
    setLoading(false);
    setSpinning(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const minQ = data?.min_qualify || 30;
  const myOffers = data?.my_offers || 0;
  const myQual = myOffers >= minQ;
  const pct = Math.min(100, Math.round((myOffers / minQ) * 100));
  const rem = Math.max(0, minQ - myOffers);
  const lb = data?.leaderboard || [];

  return (
    <div className="space-y-3.5 pb-6">
      {/* Main ₹10,000 Pool Card */}
      <div className="duo-card p-4 bg-white border-2 border-[#FFD28A] space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFF3D6] border border-[#FFD28A] text-[#B86800] text-[10px] font-black uppercase tracking-wider">
              <Trophy size={11} /> 3-Day Birthday Special
            </span>
            <h2 className="mt-2 text-[32px] font-black text-[#2B2B2B] leading-none num">
              ₹10,000 <span className="text-[16px] font-black text-[#FF9600]">prize pool</span>
            </h2>
            <p className="text-[12px] font-bold text-[#666666] mt-1">
              Every qualified user wins · need <b>{minQ}+ approved Mega Offers</b>
            </p>
          </div>
          <button
            type="button"
            onClick={() => load(true)}
            className="w-9 h-9 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] grid place-items-center text-[#46A302] active:scale-95 transition shrink-0"
          >
            <RefreshCw size={16} className={spinning ? 'animate-spin' : ''} />
          </button>
        </div>

        {/* Live Countdown */}
        <div className="rounded-xl bg-[#FFF9EC] border border-[#FFE1A8] px-3.5 py-2.5 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[11.5px] font-black text-[#B86800]">
            <Clock size={14} /> {timer.expired ? 'Campaign Ended' : 'Ends in'}
          </span>
          <span className="text-[13px] font-black text-[#2B2B2B] num">
            {timer.expired ? 'Finalizing payouts' : timer.text}
          </span>
        </div>

        {/* Distribution Rules (No fixed winner count) */}
        <div className="flex flex-wrap gap-1.5">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E6F9D5] border border-[#BCEE8E] text-[11px] font-black text-[#46A302]">
            <CheckCircle2 size={11} /> All Qualified Users Win
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFF3D6] border border-[#FFD28A] text-[11px] font-black text-[#B86800]">
            <Sparkles size={11} /> More Offers = Bigger Share
          </span>
        </div>

        {/* Live Stats */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-[#F8F9FA] border border-[#EAEAEA] p-2.5 text-center">
            <p className="text-[10px] font-extrabold uppercase text-[#777777] flex items-center justify-center gap-1">
              <Users size={11} /> Participants
            </p>
            <p className="text-[18px] font-black text-[#2B2B2B] num mt-0.5">
              {loading ? '…' : (data?.participants ?? 0)}
            </p>
          </div>
          <div className="rounded-xl bg-[#F3FCEE] border border-[#D4F0BC] p-2.5 text-center">
            <p className="text-[10px] font-extrabold uppercase text-[#46A302]">Qualified ({minQ}+)</p>
            <p className="text-[18px] font-black text-[#46A302] num mt-0.5">
              {loading ? '…' : (data?.qualified ?? 0)}
            </p>
          </div>
        </div>
      </div>

      {/* Your Progress Card */}
      <div className="duo-card p-4 bg-white space-y-2.5">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-1.5 text-[13px] font-black text-[#2B2B2B]">
            <Crown size={15} className="text-[#58CC02]" /> Your Progress
          </p>
          <span className="px-2.5 py-0.5 rounded-full bg-[#E6F9D5] text-[#46A302] text-[11px] font-black num">
            {data?.my_rank ? `Rank #${data.my_rank}` : 'Not ranked yet'}
          </span>
        </div>

        <div className="flex items-baseline justify-between">
          <p className="text-[20px] font-black text-[#2B2B2B] num">
            {myOffers} <span className="text-[13px] font-bold text-[#777777]">/ {minQ} Mega Offers</span>
          </p>
          <span className="text-[11.5px] font-extrabold text-[#46A302]">
            {myQual ? 'Qualified! Keep going' : `${rem} more to qualify`}
          </span>
        </div>

        <div className="h-2.5 rounded-full bg-[#EDEDED] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#58CC02] transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>

        {onGoMega && (
          <button
            type="button"
            onClick={onGoMega}
            className="btn-primary w-full !py-2.5 !text-[12.5px] mt-1"
          >
            Complete Mega Offers Now →
          </button>
        )}
      </div>

      {/* Live Standings */}
      <div className="duo-card p-4 bg-white space-y-2.5">
        <div className="flex items-center justify-between">
          <p className="text-[12px] font-black uppercase tracking-wider text-[#555555]">
            Live Standings (Fresh Start)
          </p>
          <span className="text-[10.5px] font-bold text-[#888888]">Auto-updates</span>
        </div>

        {lb.length === 0 ? (
          <div className="py-6 text-center space-y-1">
            <p className="text-[13px] font-black text-[#2B2B2B]">Fresh campaign just started!</p>
            <p className="text-[11.5px] font-bold text-[#777777]">
              Complete your first Mega Offer to take Rank #1.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#F0F0F0]">
            {lb.map((r) => (
              <div key={r.telegram_id} className={`py-2.5 flex items-center gap-2.5 ${r.is_me ? 'bg-[#F3FCEE] -mx-2 px-2 rounded-xl' : ''}`}>
                <span className={`w-7 h-7 rounded-lg grid place-items-center text-[11.5px] font-black num ${r.rank <= 3 ? 'bg-[#FFF3D6] text-[#B86800]' : 'bg-[#F3F4F6] text-[#555555]'}`}>
                  #{r.rank}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-black text-[#2B2B2B] truncate">
                    {r.name} {r.is_me ? '(You)' : ''}
                  </p>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-black num ${r.qualified ? 'bg-[#E6F9D5] text-[#46A302]' : 'bg-[#F3F4F6] text-[#555555]'}`}>
                  {r.offers} offers{r.qualified ? ' ✓' : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
