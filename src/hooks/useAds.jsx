import { useEffect, useState, useCallback, useRef } from 'react';
import { sb } from '../lib/supabase';

const DEFAULT_ZONE = '12387901';
const ADSGRAM_BLOCK_ID = '64105';
const ADSGRAM_ACTIONS = new Set(['start', 'time_boost', 'coin_boost']);
let cfg = null;

export function useAds() {
  const [modal, setModal] = useState(null);
  const busyRef = useRef(false);

  useEffect(() => {
    sb.from('ad_settings').select('*').limit(1).single().then(({ data }) => {
      if (data) cfg = data;
    });
  }, []);

  const runFallback = useCallback((onComplete) => {
    const waitTime = Number(cfg?.cooldown_sec) || 3;
    setModal(waitTime);
    let n = waitTime;
    const t = setInterval(() => {
      n--;
      if (n <= 0) {
        clearInterval(t);
        setModal(null);
        busyRef.current = false;
        onComplete();
      } else {
        setModal(n);
      }
    }, 1000);
  }, []);

  const runMonetag = useCallback((onComplete) => {
    const adFunc =
      window[`show_${DEFAULT_ZONE}`] ||
      (cfg?.zone_id ? window[`show_${cfg.zone_id}`] : null);

    if (typeof adFunc === 'function') {
      Promise.resolve(adFunc())
        .then(() => {
          busyRef.current = false;
          onComplete();
        })
        .catch(() => {
          runFallback(onComplete);
        });
      return;
    }

    runFallback(onComplete);
  }, [runFallback]);

  const triggerRewardedAd = useCallback((actionType, onComplete) => {
    if (busyRef.current) return;

    if (cfg && (!cfg.ads_enabled || cfg['ad_on_' + actionType] === false)) {
      return onComplete();
    }

    busyRef.current = true;

    if (ADSGRAM_ACTIONS.has(actionType) && window.Adsgram && typeof window.Adsgram.init === 'function') {
      try {
        const AdController = window.Adsgram.init({ blockId: ADSGRAM_BLOCK_ID });
        AdController.show()
          .then(() => {
            busyRef.current = false;
            onComplete();
          })
          .catch(() => {
            runMonetag(onComplete);
          });
        return;
      } catch {
        runMonetag(onComplete);
        return;
      }
    }

    runMonetag(onComplete);
  }, [runMonetag]);

  const AdModal = modal ? (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm grid place-items-center">
      <div className="card p-8 text-center space-y-2 max-w-xs mx-4 shadow-pop">
        <p className="lbl">Sponsored</p>
        <p className="num text-4xl font-bold text-emerald-600">{modal}s</p>
        <p className="text-xs text-slate-500">Reward unlocks after the ad...</p>
      </div>
    </div>
  ) : null;

  return { triggerRewardedAd, AdModal };
}
