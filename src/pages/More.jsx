/* More — one clean menu for everything that isn't a main tab.
   Uses the same go(name) router as the rest of the app, so it never needs to know
   how a destination is displayed (page vs. popup). */
import { ListChecks, Zap, Users, User, MessageCircle, ChevronRight } from 'lucide-react';

const ITEMS = [
  ['Tasks',   ListChecks,    'Daily tasks & check-in',      'Earn extra HNR every day',     'from-violet-400 to-fuchsia-500'],
  ['Boost',   Zap,           'Boost',                       'Upgrade your mining speed',    'from-amber-300 to-orange-400'],
  ['Refer',   Users,         'Invite & Earn',               'Friends, milestones, rewards', 'from-rose-400 to-pink-500'],
  ['Profile', User,          'Profile',                     'Your account and stats',       'from-sky-300 to-cyan-400'],
  ['Support', MessageCircle, 'Support',                     'Chat with our team',           'from-emerald-300 to-lime-300'],
];

export default function More({ go }) {
  return (
    <div className="p-4 space-y-3">
      <div className="px-1 pb-1">
        <h1 className="text-[22px] font-extrabold">More</h1>
        <p className="text-[12.5px] text-emerald-200/60 mt-0.5">Everything else, one tap away</p>
      </div>
      {ITEMS.map(([name, Icon, title, sub, grad]) => (
        <button key={name} onClick={() => { window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light'); go(name); }}
          className="w-full text-left flex items-center gap-3.5 rounded-2xl border border-emerald-500/20 bg-[#07110B] px-4 py-3.5 transition active:scale-[0.98] active:bg-[#0B1A12]">
          <span className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${grad} text-[#06150D] grid place-items-center shrink-0 shadow-lg`}><Icon size={21} strokeWidth={2.3} /></span>
          <span className="flex-1 min-w-0">
            <span className="block text-[15px] font-bold text-white leading-tight">{title}</span>
            <span className="block text-[12px] text-emerald-200/60 mt-0.5">{sub}</span>
          </span>
          <ChevronRight size={18} className="text-emerald-400/60 shrink-0" />
        </button>
      ))}
    </div>
  );
}
