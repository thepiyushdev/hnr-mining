import { User, MessageCircle, ChevronRight } from 'lucide-react';
import { DuoSquareHero, DuoImageTile } from '../components/DuoUI.jsx';

export default function More({ go }) {
  const tap = (name) => {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light');
    go(name);
  };

  return (
    <div className="p-4 space-y-4">
      <DuoSquareHero
        img="/ui/invite_card.webp"
        tag="4X Reward"
        title="Earn $2 / Friend"
        cta="Invite"
        onCta={() => tap('Refer')}
      />

      <div className="grid grid-cols-2 gap-3">
        <DuoImageTile img="/ui/chest_card.webp" title="Quests" tag="+HNR" onClick={() => tap('Tasks')} />
        <DuoImageTile img="/ui/creator.webp" title="Bounties" tag="10K" accent="orange" onClick={() => tap('Tasks')} />
        <DuoImageTile img="/ui/cash_card.webp" title="Cash Mode" tag="Instant" accent="orange" onClick={() => tap('Cash Mode')} />
        <DuoImageTile img="/ui/games_card.webp" title="Games" tag="Play" onClick={() => tap('Games')} />
      </div>

      <div className="space-y-2.5 pt-1">
        {[
          ['Boost', User, 'Boost Speed'],
          ['Profile', User, 'Profile'],
          ['Support', MessageCircle, 'Support'],
        ].map(([name, Icon, label]) => (
          <button
            key={name}
            type="button"
            onClick={() => tap(name)}
            className="duo-card w-full flex items-center gap-3.5 px-4 py-3 active:translate-y-[2px] active:border-b-2 transition bg-white"
          >
            <span
              className="duo-solid w-9 h-9 rounded-xl grid place-items-center shrink-0"
              style={{ backgroundColor: '#0066EB', boxShadow: '0 3px 0 #0066EB' }}
            >
              <Icon size={18} strokeWidth={2.6} className="text-white" />
            </span>
            <span className="flex-1 text-left text-[15px] font-extrabold text-[#0F172A]">{label}</span>
            <ChevronRight size={18} strokeWidth={3} className="text-[#8E8E8E]" />
          </button>
        ))}
      </div>
    </div>
  );
}
