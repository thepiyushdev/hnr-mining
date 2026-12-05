import { createClient } from '@supabase/supabase-js';

const {
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  MYLEAD_POSTBACK_KEY,
  BOT_TOKEN,
  WEBAPP_URL = 'https://hnr-mining.vercel.app',
} = process.env;
const SECRET = MYLEAD_POSTBACK_KEY || 'hnr_ml_8492k';

async function findReferrerTgId(db, tgId) {
  try {
    const { data: u } = await db.from('users').select('*').eq('telegram_id', tgId).maybeSingle();
    if (!u) return null;

    const refVal = u.referred_by ?? u.referrer_id ?? u.invited_by ?? u.ref_by ?? null;
    if (refVal) {
      const str = String(refVal).trim();
      if (str.includes('-')) {
        const { data: r } = await db.from('users').select('telegram_id').eq('id', str).maybeSingle();
        if (r?.telegram_id) return Number(r.telegram_id);
      } else if (/^\d+$/.test(str)) {
        const { data: r } = await db.from('users').select('telegram_id').eq('telegram_id', Number(str)).maybeSingle();
        if (r?.telegram_id) return Number(r.telegram_id);
      } else {
        const { data: r } = await db.from('users').select('telegram_id').eq('ref_code', str).maybeSingle();
        if (r?.telegram_id) return Number(r.telegram_id);
      }
    }
  } catch {}
  return null;
}

export default async function handler(req, res) {
  try {
    const q = { ...(req.query || {}), ...(req.body && typeof req.body === 'object' ? req.body : {}) };
    if (q.key !== SECRET) return res.status(403).send('Forbidden');

    const status = String(q.status || '').toLowerCase();
    if (status && !['approved', 'pre_approved', 'pre-approved'].includes(status)) {
      return res.status(200).send('OK');
    }

    const tgId = Number(q.player_id || q.playerId || 0);
    const payoutUsd = Number(q.payout_decimal || q.payout || 0);
    let reward = Math.round(Number(q.virtual_amount || 0));
    if (!reward && payoutUsd > 0) reward = Math.round(payoutUsd * 1000);

    if (!tgId || !Number.isFinite(reward) || reward <= 0) {
      return res.status(200).send('OK');
    }
    reward = Math.min(reward, 50000);

    const source = String(q.source || 'offerwall').toLowerCase() === 'survey' ? 'survey' : 'offerwall';
    const txId = q.transaction_id ? String(q.transaction_id) : null;

    const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data } = await db.rpc('credit_offer_points', {
      p_tg_id: tgId,
      p_hnr: reward,
      p_source: source,
      p_tx_id: txId,
      p_usd: Number.isFinite(payoutUsd) ? payoutUsd : 0,
    });

    if (data?.ok && !data?.duplicate) {
      if (BOT_TOKEN) {
        const usdtEst = (reward / 2000).toFixed(2);
        await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: tgId,
            parse_mode: 'HTML',
            text: `🎉 <b>+${reward.toLocaleString()} Cash HNR Credited!</b>\n\nSource: ${source === 'survey' ? 'Survey' : 'Offerwall'}\nSwap Value: ~$${usdtEst} USDT (BEP-20)\n\nOpen the <b>Earn</b> tab to swipe & withdraw once you reach 2,000 HNR ($1.00 USDT).`,
            reply_markup: { inline_keyboard: [[{ text: '💸 Open Earn Hub', web_app: { url: WEBAPP_URL } }]] },
          }),
        }).catch(() => {});
      }

      // 20% Referral Cash Commission (zero loss — only on approved leads)
      const refComm = Math.round(reward * 0.2);
      if (refComm > 0) {
        const refTgId = await findReferrerTgId(db, tgId);
        if (refTgId && refTgId !== tgId) {
          const refTx = txId ? `ref_${txId}` : `ref_${tgId}_${Date.now()}`;
          const { data: refRes } = await db.rpc('credit_offer_points', {
            p_tg_id: refTgId,
            p_hnr: refComm,
            p_source: source,
            p_tx_id: refTx,
            p_usd: 0,
          });
          if (BOT_TOKEN && refRes?.ok && !refRes?.duplicate) {
            await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chat_id: refTgId,
                parse_mode: 'HTML',
                text: `💸 <b>+${refComm.toLocaleString()} Cash HNR Commission!</b>\n\nYour invited friend completed an ${source} task and you earned <b>20% instant Cash HNR</b> (~$${(refComm / 2000).toFixed(2)} USDT).`,
                reply_markup: { inline_keyboard: [[{ text: '🚀 Invite More Friends', web_app: { url: WEBAPP_URL } }]] },
              }),
            }).catch(() => {});
          }
        }
      }
    }

    return res.status(200).send('OK');
  } catch (err) {
    console.error('MyLead postback error:', err);
    return res.status(200).send('OK');
  }
}
