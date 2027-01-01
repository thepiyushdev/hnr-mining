import { useEffect, useState } from 'react';
import { ChevronRight, Users } from 'lucide-react';
import { sb } from '../lib/supabase';
import { Pill, Bar, Sk } from './ui.jsx';

export default function EligibilityStrip({ go, refreshKey }) {
  const [p, setP] = useState(null);
  useEffect(() => {
    let live = true;
    sb.rpc('get_profile').then(({ data, error }) => {
      if (live) setP(error ? false : data);
    });
    return () => { live = false; };
  }, [refreshKey]);

  if (p === false) return null;
  if (!p) return <Sk c="h-28" />;

  const ses = Math.min(p.sessions_done, 30);
  const refs = Math.min(p.verified_refs, 3);
  const fast = p.machines.length > 0;

  return (
    <button
      type="button"
      onClick={() => go?.('Refer')}
      className="duo-card w-full p-3.5 text-left space-y-3 active:translate-y-[2px] active:border-b-2 transition bg-white"
    >
      <div className="flex items-center gap-3">
        <span className="w-11 h-11 rounded-2xl overflow-hidden shrink-0 border border-[#E6ECF5] bg-white block">
          <img src="/ui/icon_trophy.webp" alt="Milestone" loading="lazy" decoding="async" className="w-full h-full object-cover scale-[1.08]" />
        </span>
        <div className="flex-1 min-w-0">
          <p className="font-extrabold text-[14.5px] leading-tight text-[#0F172A]">Next milestone</p>
          <p className="text-[11.5px] font-bold text-[#64748B] mt-0.5 truncate">
            {p.eligible ? 'You are in the Top 20,000 pool' : fast ? 'Fast-Track active' : `${30 - ses} sessions · ${3 - refs} refs left`}
          </p>
        </div>
        <Pill c={p.eligible ? 'green' : 'amber'}>{p.eligible ? 'Eligible' : 'Top 20K'}</Pill>
        <ChevronRight size={17} strokeWidth={3} className="text-[#8E8E8E] shrink-0" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className="flex justify-between text-[10.5px] font-bold text-[#64748B] mb-1">
            <span>Sessions</span>
            <span className="num text-[#0F172A]">{ses}/30</span>
          </div>
          <Bar v={ses / 30} />
        </div>
        <div>
          <div className="flex justify-between text-[10.5px] font-bold text-[#64748B] mb-1">
            <span>Verified refs</span>
            <span className="num text-[#0F172A]">{refs}/3</span>
          </div>
          <Bar v={refs / 3} />
        </div>
      </div>
      {!p.eligible && !fast && (
        <p className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#0066EB]">
          <Users size={12} /> Tap to invite friends
        </p>
      )}
    </button>
  );
}
