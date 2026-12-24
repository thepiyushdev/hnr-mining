import { useEffect, useState } from 'react';
import { Clock, Gift, Trophy, Users, X, ArrowRight, Sparkles, CheckCircle2 } from 'lucide-react';

const END_MS = new Date('2026-12-27T18:30:00.000Z').getTime();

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

export default function BirthdayEvent({ showBanner = false, onGoCash, onGoFriends }) {
  const timer = useCountdown();
  const [open, setOpen] = useState(false);
  const [stats, setStats] = useState({
    participants: 0,
    qualified: 0,
    my_offers: 0,
    my_refs_total: 0,
    my_refs_100k: 0,
  });

  useEffect(() => {
    if (timer.expired) return;
    if (!sessionStorage.getItem('hnr_bday_seen_v1')) {
      sessionStorage.setItem('hnr_bday_seen_v1', '1');
      setOpen(true);
    }
    const initData = window.Telegram?.WebApp?.initData || '';
    fetch('/api/offer-hub', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData, action: 'bday_event_status' }),
    })
      .then((r) => r.json())
      .then((j) => { if (j?.ok) setStats(j); })
      .catch(() => {});
  }, [timer.expired]);

  if (timer.expired) return null;

  const pct = Math.min(100, Math.round((stats.my_offers / 30) * 100));

  return (
    <>
      {showBanner && (
        <div className="px-4 pt-3">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="w-full text-left relative rounded-[22px] overflow-hidden border-2 border-[#46A302] shadow-[0_5px_0_#46A302] active:translate-y-[2px] active:shadow-[0_3px_0_#46A302] transition"
          >
            <img
              src="/ui/banner_bday_main.webp"
              alt="Birthday Special"
              fetchPriority="high"
              className="w-full h-36 object-cover block"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/45 to-transparent p-3.5 flex flex-col justify-between">
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FF9600] text-white text-[10px] font-black uppercase tracking-wider">
                  <Sparkles size={10} /> 3-Day Birthday Event
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/65 text-[#FFE500] text-[10px] font-black num">
                  <Clock size={10} /> {timer.text}
                </span>
              </div>
              <div>
                <p className="text-[19px] font-black text-white leading-tight drop-shadow">
                  ₹10,000 Pool + $5 / Refer
                </p>
                <p className="text-[11px] font-extrabold text-white/90 mt-0.5">
                  30+ Mega Offers to qualify · Tap for details &amp; live stats →
                </p>
              </div>
            </div>
          </button>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-3">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-[26px] bg-white border-2 border-[#E5E5E5] shadow-2xl">
            {/* Hero Header */}
            <div className="relative">
              <img src="/ui/banner_bday_main.webp" alt="Birthday Special" className="w-full h-40 object-cover block" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/20 p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FF9600] text-white text-[10.5px] font-black uppercase tracking-wider">
                    <Gift size={12} /> Founder Birthday Special
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="w-8 h-8 rounded-full bg-black/60 text-white grid place-items-center"
                  >
                    <X size={17} />
                  </button>
                </div>
                <div>
                  <h2 className="text-[22px] font-black text-white leading-tight">
                    3-Day Mega Celebration
                  </h2>
                  <div className="inline-flex items-center gap-1.5 mt-1 px-2.5 py-0.5 rounded-lg bg-black/70 text-[#FFE500] text-[12px] font-black num">
                    <Clock size={13} /> Ends in {timer.text}
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-4 text-[#2B2B2B]">
              {/* Card 1: ₹10,000 Giveaway */}
              <div className="rounded-2xl border-2 border-[#FFD28A] bg-[#FFFBF2] overflow-hidden">
                <div className="relative h-28">
                  <img src="/ui/banner_bday_giveaway.webp" alt="₹10,000 Giveaway" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/40 to-transparent p-3.5 flex flex-col justify-center">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#FFE500]">
                      Campaign 1 · Cash Mode
                    </span>
                    <p className="text-[21px] font-black text-white leading-tight">
                      ₹10,000 Prize Pool
                    </p>
                    <p className="text-[11px] font-bold text-white/90">
                      Complete 30+ Mega Offers to qualify
                    </p>
                  </div>
                </div>
                <div className="p-3.5 space-y-2.5">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-white border border-[#F0E2C4] p-2">
                      <p className="text-[10px] font-extrabold text-[#777777] uppercase">Participants</p>
                      <p className="text-[15px] font-black text-[#2B2B2B] num">{stats.participants}</p>
                    </div>
                    <div className="rounded-xl bg-white border border-[#F0E2C4] p-2">
                      <p className="text-[10px] font-extrabold text-[#777777] uppercase">Qualified</p>
                      <p className="text-[15px] font-black text-[#46A302] num">{stats.qualified}</p>
                    </div>
                    <div className="rounded-xl bg-white border border-[#F0E2C4] p-2">
                      <p className="text-[10px] font-extrabold text-[#777777] uppercase">Your Offers</p>
                      <p className="text-[15px] font-black text-[#FF9600] num">{stats.my_offers}/30</p>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="h-2 rounded-full bg-[#EFE3C8] overflow-hidden">
                      <div className="h-full bg-[#58CC02] rounded-full transition-all" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="text-[11px] font-bold text-[#555555] leading-snug">
                      • 1+ approved Mega Offer = counted as Participant.<br />
                      • <b>30+ approved Mega Offers</b> = Qualified for the ₹10,000 pool.<br />
                      • <b>More offers = bigger share</b> of the ₹10,000 distribution among all qualified users!
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => { setOpen(false); onGoCash?.(); }}
                    className="btn-primary w-full !py-2.5 !text-[12.5px] flex items-center justify-center gap-1.5"
                  >
                    <Trophy size={15} /> Go to Cash Mode Mega Offers <ArrowRight size={14} />
                  </button>
                </div>
              </div>

              {/* Card 2: $5 / Refer */}
              <div className="rounded-2xl border-2 border-[#B3E5FC] bg-[#F2FAFF] overflow-hidden">
                <div className="relative h-28">
                  <img src="/ui/banner_bday_refer.webp" alt="$5 Per Refer" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/40 to-transparent p-3.5 flex flex-col justify-center">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#7CF29C]">
                      Campaign 2 · 3-Day Boost
                    </span>
                    <p className="text-[21px] font-black text-white leading-tight">
                      $5.00 Per Friend
                    </p>
                    <p className="text-[11px] font-bold text-white/90">
                      When your friend hits 100,000 HNR
                    </p>
                  </div>
                </div>
                <div className="p-3.5 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="rounded-xl bg-white border border-[#CBEAF9] p-2">
                      <p className="text-[10px] font-extrabold text-[#777777] uppercase">3-Day Invites</p>
                      <p className="text-[15px] font-black text-[#1CB0F6] num">{stats.my_refs_total}</p>
                    </div>
                    <div className="rounded-xl bg-white border border-[#CBEAF9] p-2">
                      <p className="text-[10px] font-extrabold text-[#777777] uppercase">Hit 100k ($5 Each)</p>
                      <p className="text-[15px] font-black text-[#46A302] num">{stats.my_refs_100k}</p>
                    </div>
                  </div>

                  <p className="text-[11px] font-bold text-[#555555] leading-snug flex items-start gap-1.5">
                    <CheckCircle2 size={14} className="text-[#58CC02] shrink-0 mt-0.5" />
                    <span>
                      Invite friends during these <b>3 days</b>. Even if they reach <b>100,000 HNR</b> 10 days later, your <b>$5 reward</b> still counts!
                    </span>
                  </p>

                  <button
                    type="button"
                    onClick={() => { setOpen(false); onGoFriends?.(); }}
                    className="w-full py-2.5 rounded-xl bg-[#1CB0F6] text-white font-black text-[12.5px] shadow-[0_4px_0_#148EC7] active:translate-y-[2px] flex items-center justify-center gap-1.5"
                  >
                    <Users size={15} /> Invite Friends Now ($5 Each) <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
