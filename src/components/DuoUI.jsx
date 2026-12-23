import { ArrowRight, ChevronRight } from 'lucide-react';

const BANNER_THEMES = {
  green:  { bg: '#58CC02', lip: '#58A700', accent: '#46A302' },
  blue:   { bg: '#1CB0F6', lip: '#1899D6', accent: '#1282B8' },
  orange: { bg: '#FF9600', lip: '#E08200', accent: '#CC7600' },
  purple: { bg: '#CE82FF', lip: '#A568CC', accent: '#9352BD' },
  red:    { bg: '#FF4B4B', lip: '#EA2B2B', accent: '#D62020' },
};

export function DuoBanner({
  color = 'green',
  unit,
  title,
  sub,
  icon: Icon,
  cta,
  onCta,
  secondaryCta,
  onSecondary,
}) {
  const t = BANNER_THEMES[color] || BANNER_THEMES.green;
  return (
    <div
      className="duo-banner relative overflow-hidden rounded-[22px] p-4 text-white"
      style={{
        backgroundColor: t.bg,
        border: `2px solid ${t.lip}`,
        boxShadow: `0 5px 0 ${t.lip}`,
      }}
    >
      {/* Playful subtle circles */}
      <span
        className="pointer-events-none absolute -right-6 -top-6 w-28 h-28 rounded-full opacity-25"
        style={{ backgroundColor: '#FFFFFF' }}
      />
      <span
        className="pointer-events-none absolute right-10 -bottom-10 w-24 h-24 rounded-full opacity-15"
        style={{ backgroundColor: '#FFFFFF' }}
      />

      <div className="relative z-10 flex items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          {unit && (
            <p className="text-[11px] font-black uppercase tracking-[0.12em] duo-banner-sub">
              {unit}
            </p>
          )}
          <h2 className="text-[21px] leading-tight font-black text-white mt-0.5">
            {title}
          </h2>
          {sub && (
            <p className="text-[12.5px] font-bold duo-banner-sub mt-1 leading-snug">
              {sub}
            </p>
          )}
        </div>

        {Icon && (
          <div
            className="w-14 h-14 rounded-2xl grid place-items-center shrink-0"
            style={{
              backgroundColor: 'rgba(255,255,255,0.22)',
              border: '2px solid rgba(255,255,255,0.35)',
            }}
          >
            <Icon size={28} strokeWidth={2.5} className="text-white" />
          </div>
        )}
      </div>

      {(cta || secondaryCta) && (
        <div className="relative z-10 flex flex-wrap items-center gap-2.5 mt-3.5">
          {cta && (
            <button
              type="button"
              onClick={onCta}
              className="duo-banner-cta-white inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[12px] font-black uppercase tracking-wider active:translate-y-[3px] transition"
            >
              {cta} <ArrowRight size={14} strokeWidth={3} />
            </button>
          )}
          {secondaryCta && (
            <button
              type="button"
              onClick={onSecondary}
              className="duo-banner-cta inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-[12px] font-black uppercase tracking-wider active:translate-y-[2px] transition"
            >
              {secondaryCta}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const TILE_TONES = {
  green:  { bg: '#58CC02', lip: '#58A700', tagBg: '#D7FFB8', tagText: '#58A700' },
  blue:   { bg: '#1CB0F6', lip: '#1899D6', tagBg: '#DDF4FF', tagText: '#1899D6' },
  orange: { bg: '#FF9600', lip: '#E08200', tagBg: '#FFF0D6', tagText: '#E08200' },
  gold:   { bg: '#FFC800', lip: '#E5A400', tagBg: '#FFF4CC', tagText: '#B87E00' },
  purple: { bg: '#CE82FF', lip: '#A568CC', tagBg: '#F3E5FF', tagText: '#9333EA' },
  red:    { bg: '#FF4B4B', lip: '#EA2B2B', tagBg: '#FFDFE0', tagText: '#EA2B2B' },
};

export function DuoTile({ icon: Icon, title, tag, color = 'green', onClick }) {
  const t = TILE_TONES[color] || TILE_TONES.green;
  return (
    <button
      type="button"
      onClick={() => {
        window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light');
        onClick?.();
      }}
      className="duo-card p-3.5 text-left flex flex-col gap-2.5 active:translate-y-[3px] active:border-b-2 transition"
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className="duo-solid w-11 h-11 rounded-2xl grid place-items-center shrink-0"
          style={{ backgroundColor: t.bg, boxShadow: `0 4px 0 ${t.lip}` }}
        >
          <Icon size={22} strokeWidth={2.6} className="text-white" />
        </span>
        {tag && (
          <span
            className="rounded-full px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-wide"
            style={{ backgroundColor: t.tagBg, color: t.tagText }}
          >
            {tag}
          </span>
        )}
      </div>
      <div className="flex items-center justify-between gap-1 pt-0.5">
        <span className="text-[14.5px] font-black text-[#3C3C3C] leading-tight truncate">
          {title}
        </span>
        <ChevronRight size={16} strokeWidth={3} className="text-[#AFAFAF] shrink-0" />
      </div>
    </button>
  );
}
