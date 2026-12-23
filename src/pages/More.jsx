import { User, MessageCircle, ChevronRight } from 'lucide-react';
import { HeroBanner, VisualTile } from '../components/VisualCard.jsx';

export default function More({ go }) {
  const tap = (name) => {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light');
    go(name);
  };

  return (
    <div className="p-4 space-y-4">
      <HeroBanner
        img="/ui/refer.png"
        badge="$2 Launch Bonus"
        goldBadge
        title="Invite. Stack. Win."
        sub="$2 in launch HNR per active friend"
        cta="Invite Now"
        onCta={() => tap('Refer')}
      />

      <div className="flex items-center justify-between px-1">
        <h3 className="font-display text-[16px] font-black text-[#0C2418]">Explore Hub</h3>
        <span className="text-[11px] font-bold text-amber-600">Tap to open</span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <VisualTile img="/ui/chest.png" title="Daily Tasks" tag="+HNR" onClick={() => tap('Tasks')} />
        <VisualTile img="/ui/creator.png" title="Bounties" tag="Creator" gold onClick={() => tap('Tasks')} />
        <VisualTile img="/ui/leaderboard.png" title="Boost Speed" tag="2X" gold onClick={() => tap('Boost')} />
        <VisualTile img="/ui/cash.png" title="Cash Mode" tag="Instant" onClick={() => tap('Cash Mode')} />
      </div>

      <div className="space-y-2.5 pt-1">
        {[
          ['Profile', User, 'Profile & Stats', 'bg-amber-100 text-amber-700'],
          ['Support', MessageCircle, 'Help & Support', 'bg-emerald-100 text-emerald-800'],
        ].map(([name, Icon, label, tone]) => (
          <button
            key={name}
            type="button"
            onClick={() => tap(name)}
            className="w-full flex items-center gap-3 rounded-2xl bg-white border border-emerald-950/10 px-3.5 py-3 shadow-[0_6px_18px_-12px_rgba(8,51,30,.16)] active:scale-[0.98] transition"
          >
            <span className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 ${tone}`}>
              <Icon size={19} strokeWidth={2.4} />
            </span>
            <span className="flex-1 text-left font-display text-[14.5px] font-extrabold text-[#0C2418]">{label}</span>
            <ChevronRight size={18} className="text-[#7A9184]" />
          </button>
        ))}
      </div>
    </div>
  );
}
