import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export default async function handler(req, res) {
  const data = req.method === 'POST' ? req.body : req.query;
  const { password, tracking_id, payout, offer_id } = data || {};

  const expectedPassword = process.env.CPAGRIP_PASSWORD || 'hanura_cpa_2026';
  if (password !== expectedPassword) {
    return res.status(403).send('Invalid password');
  }

  if (!tracking_id || !payout) {
    return res.status(400).send('Missing tracking_id or payout');
  }

  const coinsToAdd = Math.ceil(parseFloat(payout) * 1000);

  try {
    const { data: user, error: fetchError } = await supabase
      .from('users')
      .select('cash_coins')
      .eq('telegram_id', tracking_id)
      .single();

    if (fetchError || !user) {
      return res.status(404).send('User not found');
    }

    const newBalance = (user.cash_coins || 0) + coinsToAdd;
    const { error: updateError } = await supabase
      .from('users')
      .update({ cash_coins: newBalance })
      .eq('telegram_id', tracking_id);

    if (updateError) throw updateError;

    return res.status(200).send('OK');
  } catch (err) {
    console.error('Postback error:', err);
    return res.status(500).send('Server error');
  }
}
