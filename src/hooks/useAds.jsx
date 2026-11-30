import { useEffect, useState, useCallback } from 'react';
import { sb } from '../lib/supabase';

let cfg = null;

export function useAds() {
  const [modal, setModal] = useState(null);

  useEffect(() => {
    sb.from('ad_settings').select('*').limit(1).single().then(({ data }) => {
      if (data) {
        cfg = data;
        // Inject SDK script dynamically if script_url exists
        if (data.script_url && data.zone_id) {
          const scriptId = 'monetag-sdk';
          if (!document.getElementById(scriptId)) {
            const s = document.createElement('script');
            s.id = scriptId;
            s.src = data.script_url;
            s.setAttribute('data-zone', data.zone_id);
            document.body.appendChild(s);
          }
        }
      }
    });
  }, []);

  const triggerRewardedAd = useCallback((actionType, onComplete) => {
    // If ads are disabled globally or for this specific action, just complete
    if (!cfg || !cfg.ads_enabled || cfg['ad_on_' + actionType] === false) {
      return onComplete();
    }

    const zoneId = cfg.zone_id;
    const adFunc = zoneId ? window[`show_${zoneId}`] : null;

    if (typeof adFunc === 'function') {
      try {
        adFunc().then(onComplete).catch(() => onComplete());
        return;
      } catch (e) {
        console.error("Ad trigger error:", e);
      }
    }

    // Fallback timer modal if script hasn't loaded yet
    const waitTime = Number(cfg.cooldown_sec) || 3;
    setModal(waitTime);
    let n = waitTime;
    const t = setInterval(() => {
      n--;
      if (n <= 0) {
        clearInterval(t);
        setModal(null);
        onComplete();
      } else {
        setModal(n);
      }
    }, 1000);
  }, []);

  const AdModal = modal ? (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm grid place-items-center">
      <div className="card p-8 text-center space-y-2 bg-white rounded-2xl shadow-xl max-w-xs mx-4">
        <p className="lbl uppercase tracking-wider text-xs font-semibold text-indigo-600">Sponsored Ad</p>
        <p className="num text-4xl font-bold text-slate-800">{modal}s</p>
        <p className="text-xs text-slate-500">Reward unlocks after the ad...</p>
      </div>
    </div>
  ) : null;

  return { triggerRewardedAd, AdModal };
}
