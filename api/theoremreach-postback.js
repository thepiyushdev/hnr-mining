import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

const {
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  BOT_TOKEN,
  THEOREMREACH_SECRET_KEY,
  WEBAPP_URL = 'https://hnr-mining.vercel.app',
} = process.env;

function verifyTheoremHash(req, secret) {
  if (!secret) return true;
  const incomingHash = String(req.query?.hash || '').trim();
  if (!incomingHash) return false;
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'hnr-mining.vercel.app';
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const fullUrl = `${proto}://${host}${req.url}`;
  const cleanUrl = fullUrl.replace(/([&?])hash=[^&]*/i, '').replace(/\?$/, '');
  const expected = crypto
    .createHmac('sha1', secret)
    .update(cleanUrl)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const normalizedIncoming = incomingHash
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return expected === normalizedIncoming;
}

async function notifyUser(chatId, text) {
  if (!BOT_TOKEN || !chatId) return;
  await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: [[{ text: '💸 Open Cash Mode', web_app: { url: WEBAPP_URL } }]] },
    }),
  }).catch(() => {});
}

export default async function handler(req, res) {
  try {
    const q = { ...(req.query || {}), ...(typeof req.body === 'object' && req.body ? req.body : {}) };
    const tgId = Number(q.user_id || q.uid || 0);
    const reward = Math.round(Number(q.reward || 0));
    const usd = Number(q.currency || 0) || 0;
    const txId = String(q.tx_id || q.transaction_id || `tr_${Date.now()}_${tgId}`);
    const isDebug = String(q.debug || '').toLowerCase() === 'true' || tgId === 12345;

    if (THEOREMREACH_SECRET_KEY && !verifyTheoremHash(req, THEOREMREACH_SECRET_KEY)) {
      return res.status(403).send('Invalid signature');
    }

    // Handle TheoremReach "TEST CALLBACK" button (Test User Id: 12345)
    if (isDebug) {
      return res.status(200).send('OK (test callback received)');
    }

    if (!tgId || !Number.isFinite(reward) || reward <= 0) {
      return res.status(200).send('OK (ignored invalid reward)');
    }

    const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const { data, error: rpcErr } = await db.rpc('credit_offer_points', {
      p_tg_id: tgId,
      p_hnr: reward,
      p_source: 'theoremreach',
      p_tx_id: txId,
      p_usd: usd,
    });

    if (rpcErr || !data?.ok) {
      // Duplicate tx check or fallback update
      const { data: existing } = await db
        .from('offer_credits')
        .select('id')
        .eq('tx_id', txId)
        .maybeSingle();
      if (existing) return res.status(200).send('OK (duplicate)');

      const { data: uRow } = await db
        .from('users')
        .select('id, offer_points')
        .eq('telegram_id', tgId)
        .maybeSingle();
      if (!uRow) return res.status(200).send('OK (user not found)');

      await db.from('users').update({ offer_points: Number(uRow.offer_points || 0) + reward }).eq('id', uRow.id);
      await db.from('offer_credits').insert({
        telegram_id: tgId,
        hnr_amount: reward,
        source: 'theoremreach',
        tx_id: txId,
        usd_amount: usd,
      }).catch(() => {});
    }

    await notifyUser(
      tgId,
      `🎉 <b>Survey Reward Credited!</b>\n\n<b>+${reward.toLocaleString()} Cash HNR</b> has been added to your Cash Mode vault from Paid Surveys!`
    );

    return res.status(200).send('1');
  } catch (err) {
    return res.status(500).send(err.message);
  }
}
