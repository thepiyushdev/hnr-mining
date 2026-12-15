import { sb } from './supabase';

/**
 * POSTs one action to /api/mining-hub with the same credentials your
 * /api/ref-milestones calls already use (Telegram initData + Supabase token).
 * Throws an Error with `.status` set when the server answers with an error;
 * `.status` is undefined for network failures.
 */
export async function hubCall(action, body = {}) {
  const { data: sess } = await sb.auth.getSession();
  let r;
  try {
    r = await fetch('/api/mining-hub', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        ...body,
        initData: window.Telegram?.WebApp?.initData || '',
        access_token: sess?.session?.access_token || '',
      }),
    });
  } catch (e) {
    throw new Error('Network error — check your connection');
  }
  let j = null;
  try { j = await r.json(); } catch { /* non-JSON error page */ }
  if (!r.ok || !j?.ok) {
    const err = new Error(j?.error || 'Request failed');
    err.status = r.status;
    throw err;
  }
  return j;
}

export const haptic = (kind = 'light') =>
  window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.(kind);
