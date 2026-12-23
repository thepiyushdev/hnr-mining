import { ListChecks, Zap, Users, Gift, Gamepad2, User, MessageCircle, ChevronRight } from 'lucide-react';
import { DuoBanner, DuoTile } from '../components/DuoUI.jsx';

export default function More({ go }) {
  const tap = (name) => {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light');
    go(name);
  };

  return (
    <div className="p-4 space-y-4">
      <DuoBanner
        color="orange"
        unit="4X LAUNCH QUEST"
        title="Invite & Earn $2"
        sub="$2 in HNR per friend who hits 100k"
        icon={Users}
        cta="Invite Friends"
        onCta={() => tap('Refer')}
      />

      <div className="flex items-center justify-between px-1">
        <h3 className="text-[16px] font-black text-[#3C3C3C]">Quests & Hub</h3>
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#1CB0F6]">Tap to start</span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <DuoTile icon={ListChecks} title="Daily Quests" tag="+HNR" color="green" onClick={() => tap('Tasks')} />
        <DuoTile icon={Zap} title="Super Boost" tag="2X" color="orange" onClick={() => tap('Boost')} />
        <DuoTile icon={Gift} title="Cash Mode" tag="Instant" color="gold" onClick={() => tap('Cash Mode')} />
        <DuoTile icon={Gamepad2} title="Arcade" tag="Play" color="purple" onClick={() => tap('Games')} />
      </div>

      <div className="space-y-2.5 pt-1">
        {[
          ['Profile', User, 'My Profile & Stats', '#1CB0F6', '#1899D6'],
          ['Support', MessageCircle, 'Help & Support', '#58CC02', '#58A700'],
        ].map(([name, Icon, label, bg, lip]) => (
          <button
            key={name}
            type="button"
            onClick={() => tap(name)}
            className="duo-card w-full flex items-center gap-3.5 px-4 py-3.5 active:translate-y-[2px] active:border-b-2 transition"
          >
            <span
              className="duo-solid w-10 h-10 rounded-xl grid place-items-center shrink-0"
              style={{ backgroundColor: bg, boxShadow: `0 3px 0 ${lip}` }}
            >
              <Icon size={20} strokeWidth={2.6} className="text-white" />
            </span>
            <span className="flex-1 text-left text-[15px] font-black text-[#3C3C3C]">{label}</span>
            <ChevronRight size={18} strokeWidth={3} className="text-[#AFAFAF]" />
          </button>
        ))}
      </div>
    </div>
  );
}
