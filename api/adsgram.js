import { createClient } from '@supabase/supabase-js';

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;

export default async function handler(req, res) {
  try {
    const tgId = Number(req.query?.userid || req.query?.userId || 0);
    if (!tgId) return res.status(200).json({ ok: true });

    const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: user } = await db
      .from('users')
      .select('id, points')
      .eq('telegram_id', tgId)
      .maybeSingle();

    if (user) {
      await db.from('users').update({ points: Number(user.points || 0) + 200 }).eq('id', user.id);
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('AdsGram callback error:', err);
    return res.status(200).json({ ok: false });
  }
}
