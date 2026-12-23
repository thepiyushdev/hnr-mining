import { ArrowRight, ChevronRight } from 'lucide-react';

export function HeroBanner({ img, badge, title, sub, cta, onCta, secondaryCta, onSecondary, goldBadge }) {
  return (
    <div className="hero-emerald relative overflow-hidden rounded-[26px] p-5">
      {/* Subtle ambient gold + lime glow */}
      <span className="pointer-events-none absolute -top-12 -right-10 w-44 h-44 rounded-full bg-amber-400/20 blur-3xl" />
      <span className="pointer-events-none absolute -bottom-14 -left-10 w-40 h-40 rounded-full bg-lime-400/15 blur-3xl" />

      <div className="relative z-10 flex items-center gap-3.5">
        <div className="flex-1 min-w-0 space-y-2.5">
          {badge && (
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${goldBadge ? 'bg-amber-400/20 border border-amber-300/45 text-amber-200' : 'bg-lime-400/15 border border-lime-300/35 text-lime-200'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${goldBadge ? 'bg-amber-300' : 'bg-lime-300'}`} />
              {badge}
            </span>
          )}
          <h2 className="font-display text-[22px] leading-[1.12] font-black text-white tracking-tight">
            {title}
          </h2>
          {sub && <p className="text-[12px] text-emerald-100/75 leading-snug">{sub}</p>}

          {(cta || secondaryCta) && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {cta && (
                <button
                  type="button"
                  onClick={onCta}
                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#C4FA5E] to-[#A3E635] text-[#062415] px-4 py-2 text-[12.5px] font-black shadow-[0_8px_20px_-6px_rgba(163,230,53,.65)] active:scale-95 transition"
                >
                  {cta} <ArrowRight size={14} strokeWidth={2.8} />
                </button>
              )}
              {secondaryCta && (
                <button
                  type="button"
                  onClick={onSecondary}
                  className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-300/45 text-amber-200 px-3 py-2 text-[11.5px] font-extrabold active:scale-95 transition"
                >
                  {secondaryCta}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="w-[126px] sm:w-[138px] shrink-0">
          <div className="relative rounded-2xl overflow-hidden border border-amber-300/25 bg-[#052113] shadow-[0_12px_28px_-10px_rgba(0,0,0,.65)] aspect-[4/3]">
            <img src={img} alt="" loading="eager" decoding="async" className="w-full h-full object-cover scale-[1.04]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function VisualTile({ img, title, tag, onClick, gold = false }) {
  return (
    <button
      type="button"
      onClick={() => {
        window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light');
        onClick?.();
      }}
      className="group relative overflow-hidden rounded-[22px] p-2.5 text-left transition active:scale-[0.97] bg-gradient-to-b from-[#0E462A] to-[#062516] border border-amber-300/20 shadow-[0_12px_26px_-14px_rgba(6,36,21,.55)]"
    >
      <div className="relative w-full aspect-square rounded-[16px] overflow-hidden bg-[#041D11] border border-white/10">
        <img
          src={img}
          alt={title}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover transition duration-300 group-active:scale-105"
        />
        {tag && (
          <span
            className={`absolute top-2 left-2 rounded-full px-2 py-0.5 text-[10px] font-black tracking-wide shadow ${
              gold
                ? 'bg-gradient-to-r from-amber-300 to-amber-500 text-[#261402]'
                : 'bg-[#B5F24A] text-[#062415]'
            }`}
          >
            {tag}
          </span>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 px-1 pt-2.5 pb-0.5">
        <span className="font-display text-[14px] font-extrabold text-white leading-tight truncate">
          {title}
        </span>
        <span
          className={`w-7 h-7 rounded-full grid place-items-center shrink-0 shadow ${
            gold
              ? 'bg-gradient-to-br from-amber-300 to-amber-500 text-[#261402]'
              : 'bg-[#B5F24A] text-[#062415]'
          }`}
        >
          <ChevronRight size={15} strokeWidth={3} />
        </span>
      </div>
    </button>
  );
}

export function MiniStripBanner({ img, title, tag, onClick, gold = false }) {
  return (
    <button
      type="button"
      onClick={() => {
        window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light');
        onClick?.();
      }}
      className="w-full flex items-center gap-3.5 rounded-[22px] bg-white border border-emerald-950/10 p-2.5 pr-3.5 text-left shadow-[0_8px_22px_-12px_rgba(8,51,30,.15)] active:scale-[0.98] transition"
    >
      <div className="w-14 h-14 rounded-2xl overflow-hidden shrink-0 bg-[#062415] border border-amber-400/30">
        <img src={img} alt={title} loading="lazy" decoding="async" className="w-full h-full object-cover" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-display text-[15px] font-extrabold text-[#0C2418] truncate">{title}</p>
        {tag && (
          <span className={`inline-block mt-0.5 text-[11px] font-bold ${gold ? 'text-amber-600' : 'text-emerald-700'}`}>
            {tag}
          </span>
        )}
      </div>
      <span className={`w-8 h-8 rounded-full grid place-items-center shrink-0 ${gold ? 'bg-amber-100 text-amber-700' : 'bg-[#EFF5E4] text-[#0A3B23]'}`}>
        <ChevronRight size={17} strokeWidth={2.6} />
      </span>
    </button>
  );
}
