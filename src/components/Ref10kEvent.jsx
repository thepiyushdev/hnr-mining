import { useEffect, useState, useCallback } from 'react';
import {
  Clock,
  Copy,
  Share2,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  X,
  CheckCircle2,
  RefreshCw,
  Landmark,
  ArrowRight,
} from 'lucide-react';
import { openLink } from '../lib/tg';
import { toast } from './ui.jsx';

const END_MS = new Date('2027-01-25T15:30:00.000Z').getTime();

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

export default function Ref10kEvent({ showBanner = false, onGoFriends }) {
  const timer = useCountdown();
  const [open, setOpen] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [data, setData] = useState({
    pool_usd: 10000,
    min_mining_claims: 2,
    total_verified_global: 0,
    per_ref_usd: 0,
    my_verified: 0,
    my_pending: 0,
    my_rank: null,
    my_share_usd: 0,
    ref_link: 'https://t.me/HNRCOIN_bot',
    leaderboard: [],
  });

  const load = useCallback(async (manual = false) => {
    if (manual) setSpinning(true);
    try {
      const initData = window.Telegram?.WebApp?.initData || '';
      const r = await fetch('/api/offer-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData, action: 'ref10k_event_status' }),
      });
      const j = await r.json();
      if (j?.ok) setData(j);
    } catch {}
    setSpinning(false);
  }, []);

  useEffect(() => {
    if (timer.expired) return;
    if (!sessionStorage.getItem('hnr_ref10k_seen_v1')) {
      sessionStorage.setItem('hnr_ref10k_seen_v1', '1');
      setOpen(true);
    }
    load();
  }, [timer.expired, load]);

  if (timer.expired) return null;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(data.ref_link);
      toast('success', 'Invite Link Copied!', 'Share with friends to grow your $10,000 share');
    } catch {
      toast('warn', 'Copy Link', data.ref_link);
    }
  };

  const shareTg = () => {
    const text =
      'HanuraCoin ($23M Funded Project) just launched a 30-Day $10,000 $HNR Referral Pool! Join via my link & complete 2 mining claims to start earning:';
    const url = `https://t.me/share/url?url=${encodeURIComponent(data.ref_link)}&text=${encodeURIComponent(text)}`;
    openLink(url);
  };

  return (
    <>
      {showBanner && (
        <div className="px-4 pt-3 space-y-2.5">
          {/* $23M Project Funding Showcase Strip */}
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="w-full text-left duo-card bg-gradient-to-r from-[#0F2A1D] via-[#133826] to-[#0E261B] border-2 border-[#34D399]/50 px-3.5 py-2.5 flex items-center justify-between gap-2.5 active:scale-[0.99] transition"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[#58CC02]/20 border border-[#58CC02]/50 grid place-items-center text-[#7CF29C] shrink-0">
                <Landmark size={18} />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-wider text-[#7CF29C] flex items-center gap-1">
                  <ShieldCheck size={11} /> Project Funding Secured
                </p>
                <p className="text-[15px] font-black text-white leading-tight num">
                  $23,000,000 <span className="text-[11px] font-bold text-white/75">Backed Ecosystem</span>
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#58CC02] text-[#05200C] text-[10px] font-black uppercase tracking-wide shrink-0">
              Verified
            </span>
          </button>

          {/* $10,000 in $HNR 30-Day Referral Pool Hero Banner */}
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="w-full text-left relative rounded-[22px] overflow-hidden border-2 border-[#148EC7] shadow-[0_5px_0_#148EC7] active:translate-y-[2px] active:shadow-[0_3px_0_#148EC7] transition"
          >
            <img
              src="/ui/banner_ref10k_main.webp"
              alt="$10,000 Referral Pool"
              fetchPriority="high"
              className="w-full h-40 object-cover block"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-transparent p-3.5 flex flex-col justify-between">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#1CB0F6] text-white text-[10px] font-black uppercase tracking-wider">
                  <Sparkles size={10} /> 30-Day Mega Pool
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/70 text-[#FFE500] text-[10px] font-black num">
                  <Clock size={10} /> {timer.text}
                </span>
              </div>
              <div>
                <p className="text-[22px] font-black text-white leading-tight drop-shadow num">
                  $10,000 <span className="text-[13px] font-extrabold text-[#7CF29C]">in $HNR</span>
                </p>
                <p className="text-[11px] font-extrabold text-white/90 mt-0.5">
                  Verified Refers (2+ Mining) · Est. Share:{' '}
                  <span className="text-[#FFE500] num">${data.my_share_usd.toFixed(2)}</span> →
                </p>
              </div>
            </div>
          </button>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-3">
          <div className="w-full max-w-md max-h-[91vh] overflow-y-auto rounded-[26px] bg-white border-2 border-[#E5E5E5] shadow-2xl">
            {/* Hero Header */}
            <div className="relative">
              <img
                src="/ui/banner_ref10k_main.webp"
                alt="$10,000 Referral Pool"
                className="w-full h-44 object-cover block"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/20 p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#58CC02] text-[#05200C] text-[10px] font-black uppercase tracking-wider">
                    <ShieldCheck size={12} /> $23M Funded Project
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => load(true)}
                      className="w-8 h-8 rounded-full bg-black/60 text-white grid place-items-center"
                    >
                      <RefreshCw size={14} className={spinning ? 'animate-spin' : ''} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="w-8 h-8 rounded-full bg-black/60 text-white grid place-items-center"
                    >
                      <X size={17} />
                    </button>
                  </div>
                </div>
                <div>
                  <h2 className="text-[24px] font-black text-white leading-tight num">
                    $10,000 <span className="text-[15px] text-[#7CF29C]">in $HNR Pool</span>
                  </h2>
                  <p className="text-[11.5px] font-bold text-white/90">
                    30-Day Verified Referral Campaign · Proportional Share
                  </p>
                  <div className="inline-flex items-center gap-1.5 mt-1.5 px-2.5 py-0.5 rounded-lg bg-black/75 text-[#FFE500] text-[11.5px] font-black num">
                    <Clock size={12} /> Ends in {timer.text}
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-4 text-[#2B2B2B]">
              {/* $23M Project Funding Proof Card */}
              <div className="rounded-2xl bg-gradient-to-r from-[#0F2A1D] to-[#17402B] border border-[#34D399]/40 p-3.5 text-white flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-wider text-[#7CF29C] flex items-center gap-1">
                    <Landmark size={11} /> Ecosystem &amp; Strategic Backing
                  </p>
                  <p className="text-[22px] font-black leading-tight num mt-0.5">$23,000,000</p>
                  <p className="text-[11px] font-semibold text-white/80 mt-0.5">
                    Allocated for liquidity, exchange listing &amp; community rewards
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-white/10 border border-white/20 text-[10px] font-black text-[#7CF29C] shrink-0 text-center">
                  SEED +<br />SERIES A
                </span>
              </div>

              {/* Verified Refer & Live Share Calculator */}
              <div className="rounded-2xl border-2 border-[#CBEFA9] bg-[#F6FDF0] p-3.5 space-y-3">
                <div className="flex items-center gap-3">
                  <img
                    src="/ui/icon_verified_ref.webp"
                    alt="Verified Refer"
                    className="w-14 h-14 rounded-2xl border-2 border-[#58CC02] object-cover shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] font-black text-[#2B2B2B] leading-tight">
                      Your Live Pool Share
                    </p>
                    <p className="text-[11px] font-bold text-[#555555] mt-0.5">
                      Friend must complete <b>2+ mining claims</b> to count as Verified
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-white border border-[#D4F0BC] p-2">
                    <p className="text-[9.5px] font-extrabold text-[#777777] uppercase">Verified</p>
                    <p className="text-[17px] font-black text-[#46A302] num">{data.my_verified}</p>
                  </div>
                  <div className="rounded-xl bg-white border border-[#D4F0BC] p-2">
                    <p className="text-[9.5px] font-extrabold text-[#777777] uppercase">Pending</p>
                    <p className="text-[17px] font-black text-[#FF9600] num">{data.my_pending}</p>
                  </div>
                  <div className="rounded-xl bg-white border border-[#D4F0BC] p-2">
                    <p className="text-[9.5px] font-extrabold text-[#777777] uppercase">Est. Share</p>
                    <p className="text-[16px] font-black text-[#1CB0F6] num">
                      ${data.my_share_usd.toFixed(2)}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-white border border-[#E5E5E5] p-2.5 space-y-1 text-[11px] font-bold text-[#555555] leading-snug">
                  <p className="flex items-start gap-1.5">
                    <CheckCircle2 size={13} className="text-[#58CC02] shrink-0 mt-0.5" />
                    <span>
                      <b>More Verified Refers = Bigger Share</b> of the <b>$10,000</b> pool.
                    </span>
                  </p>
                  <p className="flex items-start gap-1.5">
                    <CheckCircle2 size={13} className="text-[#58CC02] shrink-0 mt-0.5" />
                    <span>
                      Your final dollar share converts into <b>$HNR tokens</b> and unlocks at Withdrawal / TGE launch.
                    </span>
                  </p>
                  {data.total_verified_global > 0 && (
                    <p className="text-[10.5px] font-extrabold text-[#46A302] pt-0.5 num">
                      Current rate: ~${data.per_ref_usd.toFixed(2)} per verified refer ({data.total_verified_global} total verified)
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={shareTg}
                    className="btn-primary !py-2.5 !text-[12px] flex items-center justify-center gap-1.5"
                  >
                    <Share2 size={14} /> Share Invite
                  </button>
                  <button
                    type="button"
                    onClick={copyLink}
                    className="btn-soft !py-2.5 !text-[12px] flex items-center justify-center gap-1.5"
                  >
                    <Copy size={14} /> Copy Link
                  </button>
                </div>
              </div>

              {/* Top Referrers Leaderboard */}
              <div className="rounded-2xl border-2 border-[#FFD28A] bg-[#FFFBF2] overflow-hidden">
                <div className="relative h-28">
                  <img
                    src="/ui/banner_ref10k_board.webp"
                    alt="Top Referrers Leaderboard"
                    className="w-full h-full object-cover block"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-transparent p-3.5 flex flex-col justify-center">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#FFE500] flex items-center gap-1">
                      <Trophy size={11} /> Live Standings
                    </span>
                    <p className="text-[19px] font-black text-white leading-tight">
                      Top Verified Referrers
                    </p>
                    <p className="text-[11px] font-bold text-white/90">
                      {data.my_rank ? `Your Current Rank: #${data.my_rank}` : 'Invite 1 verified friend to enter the board'}
                    </p>
                  </div>
                </div>

                <div className="p-3">
                  {data.leaderboard.length === 0 ? (
                    <div className="py-5 text-center space-y-1">
                      <p className="text-[13px] font-black text-[#2B2B2B]">Campaign Just Started!</p>
                      <p className="text-[11px] font-bold text-[#777777]">
                        Be the first to get a verified referral (2+ mining claims) and claim #1.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#F2E5C9]">
                      {data.leaderboard.map((r) => (
                        <div
                          key={r.telegram_id}
                          className={`py-2 flex items-center gap-2.5 ${
                            r.is_me ? 'bg-[#E6F9D5] -mx-2 px-2 rounded-xl' : ''
                          }`}
                        >
                          <span
                            className={`w-7 h-7 rounded-lg grid place-items-center text-[11px] font-black num ${
                              r.rank <= 3
                                ? 'bg-[#FF9600] text-white'
                                : 'bg-white border border-[#EADBB8] text-[#555555]'
                            }`}
                          >
                            #{r.rank}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="text-[12.5px] font-black text-[#2B2B2B] truncate">
                              {r.name} {r.is_me ? '(You)' : ''}
                            </p>
                            <p className="text-[10.5px] font-bold text-[#777777] num">
                              {r.verified} verified {r.verified === 1 ? 'refer' : 'refers'}
                            </p>
                          </div>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#E6F9D5] border border-[#BCEE8E] text-[11px] font-black text-[#357A00] num">
                            ${r.share_usd.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {onGoFriends && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onGoFriends();
                      }}
                      className="w-full mt-3 py-2.5 rounded-xl bg-[#1CB0F6] text-white font-black text-[12px] shadow-[0_4px_0_#148EC7] active:translate-y-[2px] flex items-center justify-center gap-1.5"
                    >
                      <Users size={14} /> Open Friends Tab <ArrowRight size={14} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
