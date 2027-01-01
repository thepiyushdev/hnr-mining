import { useEffect, useState } from 'react';
import { Clock, Gift, Trophy, Users, X, ArrowRight, Sparkles, CheckCircle2 } from 'lucide-react';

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

export default function BirthdayEvent({ showBanner = false, onGoCash, onGoFriends }) {
  const timer = useCountdown();
  const [open, setOpen] = useState(false);
  const [stats, setStats] = useState({
    my_offers: 0,
    my_refs_total: 0,
    my_refs_100k: 0,
  });

  useEffect(() => {
    if (timer.expired) return;
    if (!sessionStorage.getItem('hnr_bday_seen_v1')) {
      sessionStorage.setItem('hnr_bday_seen_v1', '1');
      // auto-open replaced by Ref10kEvent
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
            className="w-full text-left relative rounded-[22px] overflow-hidden border-2 border-[#0066EB] active:translate-y-[2px] active: transition"
          >
            <img
              src="/ui/banner_bday_main.webp"
              alt="Birthday Special"
              fetchPriority="high"
              className="w-full h-36 object-cover block"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/45 to-transparent p-3.5 flex flex-col justify-between">
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#007AFF] text-white text-[10px] font-extrabold uppercase tracking-wider">
                  <Sparkles size={10} /> 3-Day Birthday Event
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/65 text-[#007AFF] text-[10px] font-extrabold num">
                  <Clock size={10} /> {timer.text}
                </span>
              </div>
              <div>
                <p className="text-[19px] font-extrabold text-white leading-tight drop-shadow">
                  ₹10,000 Pool + $5 / Refer
                </p>
                <p className="text-[11px] font-extrabold text-white/90 mt-0.5">
                  30+ Mega Offers to qualify · Tap for details →
                </p>
              </div>
            </div>
          </button>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-3">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-[26px] bg-white border border-[#E6ECF5] shadow-2xl">
            <div className="relative">
              <img src="/ui/banner_bday_main.webp" alt="Birthday Special" className="w-full h-40 object-cover block" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/20 p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#007AFF] text-white text-[10.5px] font-extrabold uppercase tracking-wider">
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
                  <h2 className="text-[22px] font-extrabold text-white leading-tight">
                    3-Day Mega Celebration
                  </h2>
                  <div className="inline-flex items-center gap-1.5 mt-1 px-2.5 py-0.5 rounded-lg bg-black/70 text-[#007AFF] text-[12px] font-extrabold num">
                    <Clock size={13} /> Ends in {timer.text}
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-4 text-[#0F172A]">
              {/* Card 1: ₹10,000 Giveaway */}
              <div className="rounded-2xl border-2 border-[#D6E8FF] bg-[#EEF6FF] overflow-hidden">
                <div className="relative h-28">
                  <img src="/ui/banner_bday_giveaway.webp" alt="₹10,000 Giveaway" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/40 to-transparent p-3.5 flex flex-col justify-center">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#007AFF]">
                      Campaign 1 · Cash Mode
                    </span>
                    <p className="text-[21px] font-extrabold text-white leading-tight">
                      ₹10,000 Prize Pool
                    </p>
                    <p className="text-[11px] font-bold text-white/90">
                      Complete 30+ Mega Offers to qualify
                    </p>
                  </div>
                </div>
                <div className="p-3.5 space-y-2.5">
                  <div className="rounded-xl bg-white border border-[#D6E8FF] px-3 py-2 flex items-center justify-between">
                    <p className="text-[11px] font-extrabold text-[#64748B] uppercase">Your Mega Offers</p>
                    <p className="text-[15px] font-extrabold text-[#007AFF] num">{stats.my_offers}/30</p>
                  </div>

                  <div className="space-y-1">
                    <div className="h-2 rounded-full bg-[#D6E8FF] overflow-hidden">
                      <div className="h-full bg-[#0066EB] rounded-full transition-all" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="text-[11px] font-bold text-[#64748B] leading-snug">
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
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#D6E8FF]">
                      Campaign 2 · 3-Day Boost
                    </span>
                    <p className="text-[21px] font-extrabold text-white leading-tight">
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
                      <p className="text-[10px] font-extrabold text-[#64748B] uppercase">3-Day Invites</p>
                      <p className="text-[15px] font-extrabold text-[#1CB0F6] num">{stats.my_refs_total}</p>
                    </div>
                    <div className="rounded-xl bg-white border border-[#CBEAF9] p-2">
                      <p className="text-[10px] font-extrabold text-[#64748B] uppercase">Hit 100k ($5 Each)</p>
                      <p className="text-[15px] font-extrabold text-[#0066EB] num">{stats.my_refs_100k}</p>
                    </div>
                  </div>

                  <p className="text-[11px] font-bold text-[#64748B] leading-snug flex items-start gap-1.5">
                    <CheckCircle2 size={14} className="text-[#0066EB] shrink-0 mt-0.5" />
                    <span>
                      Invite friends during these <b>3 days</b>. Even if they reach <b>100,000 HNR</b> 10 days later, your <b>$5 reward</b> still counts!
                    </span>
                  </p>

                  <button
                    type="button"
                    onClick={() => { setOpen(false); onGoFriends?.(); }}
                    className="w-full py-2.5 rounded-xl bg-[#1CB0F6] text-white font-extrabold text-[12.5px] active:translate-y-[2px] flex items-center justify-center gap-1.5"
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
