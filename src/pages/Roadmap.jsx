import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Rocket, Users, ShieldCheck, Trophy, X, Flag, Gift, CheckCircle2, ChevronRight } from 'lucide-react';
import { sb } from '../lib/supabase';
import { Pill, Bar, Sk, Acc, f } from '../components/ui.jsx';
import { useStats } from '../lib/stats.js';

const GOAL = 50000;

export function CommunityMilestone() {
  const st = useStats();
  if (!st) return <Sk c="h-28" />;
  const v = Number(st.verified_miners || 0);
  const pct = Math.min(1, v / GOAL);
  return (
    <div className="duo-card p-4 space-y-3 bg-white">
      <div className="flex items-center gap-3">
        <img
          src="/ui/icon_roadmap.webp"
          alt="Road to 50K"
          loading="lazy"
          decoding="async"
          className="w-11 h-11 rounded-2xl object-cover shrink-0 border border-[#E6ECF5] bg-white"
        />
        <div className="flex-1 min-w-0">
          <p className="font-extrabold text-[14.5px] leading-tight text-[#0F172A]">Road to 50K miners</p>
          <p className="text-[11.5px] text-[#64748B] mt-0.5">Telegram channel unlocks at 50,000</p>
        </div>
        <span className="rounded-full bg-[#EEF6FF] border border-[#D6E8FF] px-2.5 py-0.5 text-[11px] font-extrabold text-[#0066EB] num shrink-0">
          {(pct * 100).toFixed(pct < 0.1 ? 1 : 0)}%
        </span>
      </div>
      <div className="h-3 rounded-full bg-[#E6ECF5] overflow-hidden">
        <div className="h-full rounded-full bg-[#0066EB]" style={{ width: `${Math.max(pct > 0 ? 3 : 0, pct * 100)}%` }} />
      </div>
      <div className="flex justify-between text-[11px] font-bold">
        <span className="num text-[#0066EB]">{f(v)} verified miners</span>
        <span className="num text-[#64748B]">{f(GOAL)}</span>
      </div>
    </div>
  );
}

const PH = [
  { n: 1, icon: Rocket, title: 'Cloud Mining Launch', tag: 'Stage 0', items: ['512 pts/hr base mining rate', '3-hour mining sessions', 'Refer & Earn: +500 HNR bonus + 10% lifetime commission'] },
  { n: 2, icon: Users, title: 'Growth & Halvings', tag: '5,000 – 25,000 users', items: ['Progressive halvings (Stage 1+)', 'Daily & partner tasks', 'Anti-bot verification & leaderboard'] },
  { n: 3, icon: ShieldCheck, title: 'Community & Smart Contract', tag: 'At 50,000 miners', items: ['Official Telegram community channel launch at 50,000 verified miners', 'BEP20 smart contract deployment & audit'] },
  { n: 4, icon: Trophy, title: 'Snapshot, TGE & Airdrop', tag: 'Q1 2027', items: ['Final airdrop eligibility snapshot', '$HNR token launch (TGE)', '500,000 HNR pool for Top 20,000 eligible users', 'Exchange listing'] },
];

const FAQ = [
  ['How does mining work?', 'Start a 3-hour session, then claim your HNR Points when it ends. Your hash rate depends on the current halving stage, your permanent machines and active boosts.'],
  ['When is the airdrop?', 'The airdrop is planned for Q1 2027, after the final eligibility snapshot and the $HNR token launch. Dates are targets and may change.'],
  ['How do points become HNR?', 'Points convert proportionally into the 500,000 HNR mining reward pool, shared by the Top 20,000 eligible users.'],
  ['Why does the Telegram channel open at 50,000 users?', 'So the official channel starts with a large base of real, verified miners instead of empty or bot-filled groups.'],
];

function Sheet({ onClose }) {
  const st = useStats();
  const scroller = useRef(null);
  const [p, setP] = useState(null);
  const [open, setOpen] = useState(0);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (scroller.current) scroller.current.scrollTop = 0;
    sb.rpc('get_profile').then(({ data }) => setP(data));
    return () => { document.body.style.overflow = prevOverflow; };
  }, []);

  const users = Number(st?.total_users || 0);
  const vm = Number(st?.verified_miners || 0);
  const live = [true, users >= 5000, vm >= GOAL, false];

  return createPortal(
    <div
      ref={scroller}
      className="duo-app fixed inset-0 z-[9999] bg-white overflow-y-auto overscroll-contain"
      style={{ height: '100dvh' }}
    >
      <div className="max-w-md mx-auto min-h-full pb-10">
        <div className="sticky top-0 z-10 flex items-center gap-3 px-4 py-3 bg-white border-b-2 border-[#E6ECF5]">
          <img src="/ui/icon_roadmap.webp" alt="Roadmap" className="w-10 h-10 rounded-xl object-cover border border-[#E6ECF5] shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="font-extrabold text-[15px] leading-tight text-[#0F172A]">Roadmap & Airdrop</p>
            <p className="text-[11px] font-bold text-[#64748B]">HanuraCoin ($HNR)</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="btn-soft !p-2 !rounded-xl">
            <X size={17} strokeWidth={2.8} />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div
            className="duo-banner rounded-[22px] p-5 text-white"
            style={{ backgroundColor: '#0066EB', border: '2px solid #0066EB', boxShadow: '0 5px 0 #0066EB' }}
          >
            <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] duo-banner-sub">Airdrop pool</p>
            <p className="num text-[32px] leading-none font-extrabold mt-2 text-white">500,000 HNR</p>
            <p className="text-[12px] font-bold duo-banner-sub mt-2">Top 20,000 eligible users · planned Q1 2027</p>
          </div>

          <div className="duo-card p-4 space-y-3 bg-white">
            <div className="flex items-center gap-3">
              <span className="duo-solid w-10 h-10 rounded-xl bg-[#007AFF] grid place-items-center shrink-0" style={{ boxShadow: '0 3px 0 #0066EB' }}>
                <Flag size={18} className="text-white" strokeWidth={2.6} />
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-extrabold text-[14px] leading-tight text-[#0F172A]">Your airdrop eligibility</p>
                <p className="text-[11px] text-[#64748B] mt-0.5">Complete both — or own a machine</p>
              </div>
              {p && <Pill c={p.eligible ? 'green' : 'slate'}>{p.eligible ? 'Eligible' : 'In progress'}</Pill>}
            </div>
            {!p ? <Sk c="h-24" /> : (
              <>
                <div>
                  <div className="flex justify-between text-xs font-bold mb-1.5 text-[#0F172A]">
                    <span>Mining sessions</span>
                    <span className="num">{Math.min(p.sessions_done, 30)}/30</span>
                  </div>
                  <Bar v={p.sessions_done / 30} />
                </div>
                <div>
                  <div className="flex justify-between text-xs font-bold mb-1.5 text-[#0F172A]">
                    <span>Verified referrals</span>
                    <span className="num">{Math.min(p.verified_refs, 3)}/3</span>
                  </div>
                  <Bar v={p.verified_refs / 3} />
                </div>
                <div className={`rounded-xl p-3 text-xs font-bold flex items-center gap-2 border-2 ${p.machines.length ? 'bg-[#EEF6FF] text-[#0066EB] border-[#D6E8FF]' : 'bg-[#F3F6FA] text-[#64748B] border-[#E6ECF5]'}`}>
                  <Gift size={14} className="shrink-0" />
                  {p.machines.length ? 'Fast-Track active — machine owned' : 'OR buy any machine ($1+) for instant Fast-Track'}
                </div>
              </>
            )}
          </div>

          <CommunityMilestone />

          <h2 className="lbl px-1">Timeline</h2>
          <ol className="relative space-y-3 pl-10">
            <span className="absolute left-[17px] top-5 bottom-5 w-0.5 bg-[#E6ECF5]" />
            {PH.map((ph, i) => {
              const I = ph.icon;
              return (
                <li key={ph.n} className="relative">
                  <span
                    className={`absolute -left-10 top-3.5 w-9 h-9 rounded-full grid place-items-center border-2 ${
                      live[i] ? 'duo-solid bg-[#0066EB] border-[#0066EB] text-white' : 'bg-white border-[#E6ECF5] text-[#8E8E8E]'
                    }`}
                  >
                    <I size={16} strokeWidth={2.5} />
                  </span>
                  <div className={`duo-card p-4 space-y-2 bg-white ${live[i] ? '!border-[#0066EB]' : ''}`}>
                    <div className="flex items-center gap-2">
                      <p className="font-extrabold text-[14px] flex-1 text-[#0F172A]">Phase {ph.n} · {ph.title}</p>
                      <Pill c={live[i] ? 'green' : 'slate'}>{live[i] ? 'Live' : 'Upcoming'}</Pill>
                    </div>
                    <p className="text-[11px] font-extrabold text-[#0066EB]">{ph.tag}</p>
                    <ul className="space-y-1.5">
                      {ph.items.map((t) => (
                        <li key={t} className="flex gap-2 text-xs font-bold text-[#64748B] leading-relaxed">
                          <CheckCircle2 size={14} className={`shrink-0 mt-0.5 ${live[i] ? 'text-[#0066EB]' : 'text-[#CCCCCC]'}`} />
                          {t}
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
              );
            })}
          </ol>

          <h2 className="lbl px-1">FAQ</h2>
          <div className="duo-card divide-y-2 divide-[#E6ECF5] overflow-hidden bg-white">
            {FAQ.map(([q, a], i) => (
              <div key={q}>
                <button
                  type="button"
                  onClick={() => setOpen(open === i ? -1 : i)}
                  className="w-full p-4 flex items-center gap-2 text-left active:bg-[#F3F6FA] transition"
                >
                  <span className="flex-1 text-[13px] font-extrabold text-[#0F172A]">{q}</span>
                  <Acc open={open === i} />
                </button>
                {open === i && <p className="px-4 pb-4 text-xs font-bold text-[#64748B] leading-relaxed">{a}</p>}
              </div>
            ))}
          </div>

          <p className="text-[10.5px] font-bold text-[#64748B] text-center px-4">
            Timelines are targets, not guarantees.
          </p>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function RoadmapCard() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="duo-card w-full p-3.5 flex items-center gap-3.5 text-left active:translate-y-[2px] active:border-b-2 transition bg-white"
      >
        <img
          src="/ui/icon_roadmap.webp"
          alt="Roadmap"
          loading="lazy"
          decoding="async"
          className="w-11 h-11 rounded-2xl object-cover shrink-0 border border-[#E6ECF5] bg-white"
        />
        <div className="flex-1 min-w-0">
          <p className="font-extrabold text-[14.5px] leading-tight text-[#0F172A]">Roadmap & Airdrop</p>
          <p className="text-[11.5px] font-bold text-[#64748B] mt-0.5">Timeline · eligibility · FAQ</p>
        </div>
        <span className="rounded-full bg-[#EEF6FF] border border-[#D6E8FF] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#0066EB] shrink-0">
          Q1 2027
        </span>
        <ChevronRight size={17} strokeWidth={3} className="text-[#8E8E8E] shrink-0" />
      </button>
      {open && <Sheet onClose={() => setOpen(false)} />}
    </>
  );
}
