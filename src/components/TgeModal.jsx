import React, { useEffect, useState } from "react";

const TGE_TARGET = new Date("2027-03-23T00:00:00Z").getTime();
const TGE_START = new Date("2026-12-28T00:00:00Z").getTime();

function getTimeLeft() {
  const diff = Math.max(0, TGE_TARGET - Date.now());
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
    progress: Math.min(100, Math.max(4, Math.round(((Date.now() - TGE_START) / (TGE_TARGET - TGE_START)) * 100))),
  };
}

export default function TgeModal({ open, onClose }) {
  const [time, setTime] = useState(getTimeLeft);

  useEffect(() => {
    if (!open) return;
    setTime(getTimeLeft());
    const timer = setInterval(() => setTime(getTimeLeft()), 1000);
    return () => clearInterval(timer);
  }, [open]);

  if (!open) return null;
  const pad = (n) => String(n).padStart(2, "0");

  return (
    <div
      className="fixed inset-0 z-[999] flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[350px] rounded-[24px] bg-white border border-slate-200 shadow-2xl p-5 text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 active:scale-95"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>

        <div className="flex flex-col items-center text-center mt-1">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#007AFF] text-[11px] font-bold uppercase tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-[#007AFF] animate-pulse" />
            Target TGE &amp; Listing
          </span>
          <h2 className="mt-3 text-[25px] font-extrabold tracking-tight text-slate-900 leading-none">
            March 23, 2027
          </h2>
          <p className="mt-1 text-xs font-medium text-slate-500">
            HanuraCoin ($HNR) Token Generation Event
          </p>
        </div>

        <div className="mt-4 rounded-2xl bg-[#F4F6FA] border border-slate-200/80 p-3.5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Countdown</span>
            <span className="text-[11px] font-bold text-[#007AFF]">{time.days} Days Left</span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[
              { val: pad(time.days), label: "Days" },
              { val: pad(time.hours), label: "Hrs" },
              { val: pad(time.minutes), label: "Min" },
              { val: pad(time.seconds), label: "Sec" },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-white border border-slate-200/80 py-2 text-center">
                <div className="text-lg font-extrabold text-slate-900 leading-tight tabular-nums">{item.val}</div>
                <div className="text-[10px] font-semibold text-slate-400 uppercase mt-0.5">{item.label}</div>
              </div>
            ))}
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
            <div className="h-full rounded-full bg-[#007AFF]" style={{ width: `${time.progress}%` }} />
          </div>
        </div>

        <div className="mt-3 space-y-2">
          <div className="flex items-center gap-3 rounded-2xl bg-[#F4F6FA] border border-slate-200/70 px-3.5 py-2.5">
            <div className="w-9 h-9 shrink-0 rounded-xl bg-[#EFF6FF] text-[#007AFF] flex items-center justify-center">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
                <polyline points="16 7 22 7 22 13" />
              </svg>
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-bold text-slate-900">CEX &amp; DEX Listings</div>
              <div className="text-[11px] text-slate-500">Target launch across major exchanges &amp; DEX</div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl bg-[#F4F6FA] border border-slate-200/70 px-3.5 py-2.5">
            <div className="w-9 h-9 shrink-0 rounded-xl bg-[#EFF6FF] text-[#007AFF] flex items-center justify-center">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-bold text-slate-900">Active Miners Snapshot</div>
              <div className="text-[11px] text-slate-500">Keep mining every 3 hours to qualify</div>
            </div>
          </div>
        </div>

        <button
          onClick={onClose}
          className="mt-4 w-full py-3.5 rounded-2xl bg-[#007AFF] active:scale-[0.98] text-white font-bold text-sm shadow-lg shadow-blue-500/25 transition"
        >
          Keep Mining Now
        </button>
      </div>
    </div>
  );
}
