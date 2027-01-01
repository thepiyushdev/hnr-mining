import { ArrowRight, ChevronRight } from 'lucide-react';

/* Full-width 16:9 visual hero card (mining_hero.png, leaderboard.png, etc.) */
export function DuoVisualHero({
  img,
  badge,
  title,
  cta,
  onCta,
  secondaryCta,
  onSecondary,
}) {
  return (
    <div className="duo-card overflow-hidden">
      <div className="relative w-full aspect-[16/9] bg-[#F3F6FA] overflow-hidden">
        <img
          src={img}
          alt={title || ''}
          loading="eager"
          decoding="async"
          className="w-full h-full object-cover"
        />
        {badge && (
          <span className="duo-solid absolute top-3 left-3 rounded-full bg-[#0066EB] px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-wider text-white">
            {badge}
          </span>
        )}
      </div>

      {(title || cta || secondaryCta) && (
        <div className="p-3.5 space-y-3 bg-white">
          {title && (
            <h2 className="text-[19px] font-extrabold tracking-tight text-[#0F172A] leading-tight">
              {title}
            </h2>
          )}
          {(cta || secondaryCta) && (
            <div className="grid grid-cols-2 gap-2.5">
              {cta && (
                <button
                  type="button"
                  onClick={onCta}
                  className="btn-primary !py-2.5 !px-3 !text-[12px] w-full"
                >
                  {cta} <ArrowRight size={14} strokeWidth={3} />
                </button>
              )}
              {secondaryCta && (
                <button
                  type="button"
                  onClick={onSecondary}
                  className="btn-amber !py-2.5 !px-3 !text-[12px] w-full"
                >
                  {secondaryCta}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* Compact square-art hero card (no cropping on 1:1 images like invite_card / games_card / chest_card) */
export function DuoSquareHero({ img, tag, title, cta, onCta }) {
  return (
    <div className="duo-card p-3 flex items-center gap-3.5 bg-white">
      <div className="w-[92px] h-[92px] rounded-2xl overflow-hidden shrink-0 border border-[#E6ECF5] bg-[#F3F6FA]">
        <img src={img} alt={title} loading="eager" decoding="async" className="w-full h-full object-cover" />
      </div>
      <div className="flex-1 min-w-0 space-y-2">
        {tag && (
          <span className="inline-block rounded-full bg-[#EEF6FF] border border-[#D6E8FF] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0066EB]">
            {tag}
          </span>
        )}
        <h2 className="text-[18px] font-extrabold leading-tight text-[#0F172A] truncate">{title}</h2>
        {cta && (
          <button type="button" onClick={onCta} className="btn-primary !py-2 !px-3.5 !text-[11.5px]">
            {cta} <ArrowRight size={13} strokeWidth={3} />
          </button>
        )}
      </div>
    </div>
  );
}

/* Square 3D visual tile for 2x2 grids — minimal text */
export function DuoImageTile({ img, title, tag, accent = 'green', onClick }) {
  const isOrange = accent === 'orange';
  return (
    <button
      type="button"
      onClick={() => {
        window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light');
        onClick?.();
      }}
      className="duo-card p-2 text-left active:translate-y-[3px] active:border-b-2 transition bg-white"
    >
      <div className="relative w-full aspect-square rounded-[16px] overflow-hidden bg-[#F3F6FA]">
        <img
          src={img}
          alt={title}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover"
        />
        {tag && (
          <span
            className="duo-solid absolute top-2 left-2 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white"
            style={{
              backgroundColor: isOrange ? '#007AFF' : '#0066EB',
              boxShadow: isOrange ? '0 2px 0 #0066EB' : '0 2px 0 #0066EB',
            }}
          >
            {tag}
          </span>
        )}
      </div>
      <div className="flex items-center justify-between gap-1 px-1.5 pt-2 pb-0.5">
        <span className="text-[14.5px] font-extrabold text-[#0F172A] truncate">{title}</span>
        <ChevronRight size={16} strokeWidth={3} className="text-[#8E8E8E] shrink-0" />
      </div>
    </button>
  );
}

/* Seamless 16:10 mining rig visual card */
export function DuoMachineCard() {
  return (
    <div className="duo-card p-2.5 bg-white">
      <div className="w-full aspect-[16/10] rounded-2xl overflow-hidden bg-white">
        <img
          src="/ui/mining_core.webp"
          alt="Mining Rig"
          loading="lazy"
          decoding="async"
          className="w-full h-full object-contain"
        />
      </div>
    </div>
  );
}
