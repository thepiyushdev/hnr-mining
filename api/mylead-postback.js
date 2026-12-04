import { createClient } from '@supabase/supabase-js';

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, MYLEAD_POSTBACK_KEY } = process.env;
const SECRET = MYLEAD_POSTBACK_KEY || 'hnr_ml_8492k';

export default async function handler(req, res) {
  try {
    const q = { ...(req.query || {}), ...(req.body && typeof req.body === 'object' ? req.body : {}) };
    if (q.key !== SECRET) {
      return res.status(403).send('Forbidden');
    }

    const status = String(q.status || '').toLowerCase();
    if (status && !['approved', 'pre_approved', 'pre-approved'].includes(status)) {
      return res.status(200).send('OK');
    }

    const tgId = Number(q.player_id || q.playerId || 0);
    let reward = Math.round(Number(q.virtual_amount || 0));
    if (!reward && (q.payout_decimal || q.payout)) {
      reward = Math.round(Number(q.payout_decimal || q.payout) * 1000);
    }

    if (!tgId || !Number.isFinite(reward) || reward <= 0) {
      return res.status(200).send('OK');
    }
    reward = Math.min(reward, 50000);

    const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: user } = await db
      .from('users')
      .select('id, points')
      .eq('telegram_id', tgId)
      .maybeSingle();

    if (user) {
      await db
        .from('users')
        .update({ points: Number(user.points || 0) + reward })
        .eq('id', user.id);
    }

    return res.status(200).send('OK');
  } catch (err) {
    console.error('MyLead postback error:', err);
    return res.status(200).send('OK');
  }
}
