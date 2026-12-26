import { useEffect, useState, useCallback } from 'react';
import { RefreshCw, ExternalLink, Clock, CheckCircle2, Smartphone, AlertCircle } from 'lucide-react';
import { openLink } from '../lib/tg';
import { toast } from './ui.jsx';

const CLICK_STORAGE_KEY = 'hnr_ogads_clicked_v1';
const DAY_MS = 24 * 60 * 60 * 1000;

function readClickedMap() {
  try {
    const raw = JSON.parse(localStorage.getItem(CLICK_STORAGE_KEY) || '{}');
    const now = Date.now();
    const clean = {};
    for (const [k, ts] of Object.entries(raw || {})) {
      if (now - Number(ts) < DAY_MS) clean[k] = Number(ts);
    }
    return clean;
  } catch {
    return {};
  }
}

export default function OgadsWall() {
  const [offers, setOffers] = useState([]);
  const [completed, setCompleted] = useState([]);
  const [clickedMap, setClickedMap] = useState(() => readClickedMap());
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const initData = window.Telegram?.WebApp?.initData || '';

  const loadOffers = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const r = await fetch('/api/offer-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ogads_offers',
          initData,
          ua: navigator.userAgent || '',
        }),
      });
      const j = await r.json();
      if (!j.ok) {
        setErr(j.error || 'Could not load offers right now.');
        setOffers([]);
      } else {
        setOffers(Array.isArray(j.offers) ? j.offers : []);
        setCompleted(Array.isArray(j.completed) ? j.completed : []);
      }
    } catch {
      setErr('Network error. Tap Refresh to try again.');
    } finally {
      setLoading(false);
    }
  }, [initData]);

  useEffect(() => {
    loadOffers();
  }, [loadOffers]);

  const startOffer = (o) => {
    if (!o.link) return;
    const next = { ...clickedMap, [String(o.id)]: Date.now() };
    setClickedMap(next);
    try {
      localStorage.setItem(CLICK_STORAGE_KEY, JSON.stringify(next));
    } catch {}

    toast(
      'success',
      'Offer Opened',
      'Complete ALL steps (VPN OFF). Partner auto-verifies in 3–24 hours!'
    );

    if (window.Telegram?.WebApp?.openLink) {
      window.Telegram.WebApp.openLink(o.link, { try_instant_view: false });
    } else if (openLink) {
      openLink(o.link);
    } else {
      window.open(o.link, '_blank', 'noopener,noreferrer');
    }
  };

  const completedIds = new Set(completed.map((c) => String(c.offer_id || '')));

  return (
    <div className="space-y-3">
      <div className="rounded-2xl p-3 bg-[#091810] border border-emerald-500/30 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-lime-400/15 border border-lime-400/30 text-[10px] font-extrabold text-lime-300">
              <Clock size={10} /> AUTO-VERIFIES IN 3–24H
            </span>
            <span className="text-[11px] font-bold text-emerald-300/80">
              {loading ? 'Loading...' : `${offers.length} Live Offers`}
            </span>
          </div>
          <p className="text-[11px] text-emerald-100/75 mt-1 leading-snug">
            Finish all required steps on the offer page (not a 30s stay) with VPN OFF. Once verified by the advertiser, Cash Coins credit automatically within 3–24 hours.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOffers}
          disabled={loading}
          className="shrink-0 p-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 disabled:opacity-50"
          title="Refresh offers"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((k) => (
            <div key={k} className="rounded-2xl p-3.5 bg-[#091810] border border-emerald-500/20 animate-pulse flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-emerald-900/50 shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-2/3 rounded bg-emerald-900/50" />
                <div className="h-2.5 w-full rounded bg-emerald-900/40" />
              </div>
              <div className="w-16 h-8 rounded-xl bg-emerald-900/50 shrink-0" />
            </div>
          ))}
        </div>
      ) : err ? (
        <div className="rounded-2xl p-5 bg-[#091810] border border-amber-500/30 text-center space-y-2">
          <AlertCircle size={22} className="mx-auto text-amber-400" />
          <p className="text-xs font-bold text-white">{err}</p>
          <button
            type="button"
            onClick={loadOffers}
            className="px-4 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-xs font-bold text-emerald-200"
          >
            Try Again
          </button>
        </div>
      ) : offers.length === 0 ? (
        <div className="rounded-2xl p-5 bg-[#091810] border border-emerald-500/30 text-center space-y-1.5">
          <Smartphone size={22} className="mx-auto text-emerald-400/60" />
          <p className="text-xs font-bold text-white">No Live Offers for Your Device/Region</p>
          <p className="text-[11px] text-emerald-300/70">Turn off VPN/proxy if active, or check Mega Offer &amp; Walls.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {offers.map((o) => {
            const done = completedIds.has(String(o.id));
            const pending = !done && Boolean(clickedMap[String(o.id)]);
            return (
              <div
                key={o.id}
                className="rounded-2xl p-3.5 bg-[#091810] border border-emerald-500/30 hover:border-lime-400/50 transition space-y-2.5"
              >
                <div className="flex items-start gap-3">
                  {o.picture ? (
                    <img
                      src={o.picture}
                      alt={o.title}
                      loading="lazy"
                      className="w-12 h-12 rounded-xl object-cover bg-emerald-950 border border-white/10 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
                      <Smartphone size={20} className="text-emerald-300" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-[13px] font-extrabold text-white leading-snug line-clamp-2">
                        {o.title}
                      </h3>
                      <span className="shrink-0 px-2 py-0.5 rounded-lg bg-lime-400/15 border border-lime-400/40 text-[11px] font-black text-lime-300">
                        +{o.reward} Coins
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-100/75 mt-1 leading-relaxed">
                      {o.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[10px] font-semibold text-emerald-400/80">
                    {done
                      ? '✓ Verified & Credited'
                      : pending
                      ? '⏳ Started • Auto-verifies in 3–24h'
                      : 'Complete full steps • Verifies in 3–24h (VPN OFF)'}
                  </span>
                  <button
                    type="button"
                    onClick={() => startOffer(o)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-lime-400 to-emerald-400 hover:brightness-110 active:scale-[0.98] text-slate-950 font-black text-xs shadow shrink-0"
                  >
                    {pending ? 'Open Again' : 'Start Task'} <ExternalLink size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {completed.length > 0 && (
        <div className="rounded-2xl p-3 bg-[#091810] border border-emerald-500/25 space-y-2">
          <p className="text-[11px] font-extrabold text-lime-300 flex items-center gap-1.5">
            <CheckCircle2 size={13} /> Verified Super Offers ({completed.length})
          </p>
          <div className="space-y-1.5 max-h-40 overflow-y-auto">
            {completed.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-2 rounded-xl bg-black/35 px-2.5 py-1.5 border border-white/5 text-[11px]">
                <span className="text-white/90 truncate">{c.offer_name || `Offer #${c.offer_id}`}</span>
                <span className="font-extrabold text-lime-300 shrink-0">+{c.reward_coins} Coins</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
