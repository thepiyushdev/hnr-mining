import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

const {
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  BOT_TOKEN,
  WEBAPP_URL = 'https://hnr-mining.vercel.app',
} = process.env;

function verifyInitData(initData) {
  if (!initData || !BOT_TOKEN) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');
  const checkStr = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
  const calc = crypto.createHmac('sha256', secret).update(checkStr).digest('hex');
  if (calc !== hash) return null;
  try {
    return JSON.parse(params.get('user') || 'null');
  } catch {
    return null;
  }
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
      reply_markup: { inline_keyboard: [[{ text: '💸 Open Earn Hub', web_app: { url: WEBAPP_URL } }]] },
    }),
  }).catch(() => {});
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const { action, pw, initData } = body;
    const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    if (String(action || '').startsWith('admin_')) {
      if (!pw) return res.status(401).json({ ok: false, error: 'Missing admin password' });
      const { data: valid } = await db.rpc('verify_admin_password', { pw });
      if (!valid) return res.status(401).json({ ok: false, error: 'Unauthorized' });

      if (action === 'admin_list') {
        const [{ data: withdrawals }, { data: cfg }, { data: credits }] = await Promise.all([
          db.from('offer_withdrawals').select('*').order('id', { ascending: false }).limit(200),
          db.from('offer_hub_config').select('*').eq('id', 1).maybeSingle(),
          db.from('offer_credits').select('*').order('id', { ascending: false }).limit(50),
        ]);
        return res.status(200).json({
          ok: true,
          withdrawals: withdrawals || [],
          config: cfg || { survey_url: '', min_hnr: 2000, rate_hnr_per_usd: 2000 },
          credits: credits || [],
        });
      }

      if (action === 'admin_cash_map') {
        const ids = Array.isArray(body.ids) ? body.ids.filter(Boolean) : [];
        if (ids.length === 0) return res.status(200).json({ ok: true, map: {} });
        const { data: rows, error } = await db
          .from('users')
          .select('id, offer_points')
          .in('id', ids);
        if (error) return res.status(500).json({ ok: false, error: error.message });
        const map = {};
        for (const r of rows || []) map[r.id] = Number(r.offer_points || 0);
        return res.status(200).json({ ok: true, map });
      }

      if (action === 'admin_decide') {
        const { wid, approve, tx_hash, note } = body;
        const { data, error } = await db.rpc('decide_offer_withdrawal', {
          p_wid: Number(wid),
          p_approve: !!approve,
          p_tx: tx_hash || null,
          p_note: note || null,
        });
        if (error || !data?.ok) {
          return res.status(400).json({ ok: false, error: error?.message || data?.error || 'Action failed' });
        }
        const w = data.withdrawal;
        if (w?.telegram_id) {
          const msg = approve
            ? `✅ <b>USDT Payout Sent!</b>\n\nAmount: <b>$${Number(w.usdt_amount).toFixed(2)} USDT (BEP-20)</b>\nSwapped: ${Number(w.hnr_amount).toLocaleString()} Cash HNR\nWallet: <code>${w.wallet}</code>${w.tx_hash ? `\nTx: <code>${w.tx_hash}</code>` : ''}`
            : `❌ <b>Withdrawal Rejected & Refunded</b>\n\n<b>+${Number(w.hnr_amount).toLocaleString()} Cash HNR</b> has been refunded to your Earn Hub balance.${w.note ? `\nReason: ${w.note}` : ''}`;
          await notifyUser(w.telegram_id, msg);
        }
        return res.status(200).json({ ok: true, withdrawal: w });
      }

      if (action === 'admin_set_survey') {
        const survey_url = String(body.survey_url || '').trim();
        await db.from('offer_hub_config').upsert({ id: 1, survey_url, min_hnr: 2000, rate_hnr_per_usd: 2000 });
        return res.status(200).json({ ok: true, survey_url });
      }

      if (action === 'admin_adjust') {
        const tgId = Number(body.telegram_id || 0);
        const userId = body.user_id || null;
        const amount = Math.round(Number(body.amount || 0));
        if ((!tgId && !userId) || !Number.isFinite(amount) || amount === 0) {
          return res.status(400).json({ ok: false, error: 'Enter Telegram ID and valid amount' });
        }

        if (amount > 0 && tgId) {
          const { data, error } = await db.rpc('credit_offer_points', {
            p_tg_id: tgId,
            p_hnr: amount,
            p_source: 'admin_adjust',
            p_tx_id: null,
            p_usd: 0,
          });
          if (!error && data?.ok) {
            const { data: uRow } = await db.from('users').select('offer_points').eq('telegram_id', tgId).maybeSingle();
            return res.status(200).json({ ...data, ok: true, offer_points: Number(uRow?.offer_points || 0) });
          }
        }

        const selQ = userId
          ? db.from('users').select('id, telegram_id, offer_points').eq('id', userId).maybeSingle()
          : db.from('users').select('id, telegram_id, offer_points').eq('telegram_id', tgId).maybeSingle();
        const { data: uRow, error: selErr } = await selQ;
        if (selErr || !uRow) return res.status(404).json({ ok: false, error: 'User not found' });

        const nextBal = Math.max(0, Number(uRow.offer_points || 0) + amount);
        const { error: updErr } = await db.from('users').update({ offer_points: nextBal }).eq('id', uRow.id);
        if (updErr) return res.status(500).json({ ok: false, error: updErr.message });

        return res.status(200).json({ ok: true, offer_points: nextBal });
      }

      return res.status(400).json({ ok: false, error: 'Unknown admin action' });
    }

    const tgUser = verifyInitData(initData);
    if (!tgUser?.id) return res.status(401).json({ ok: false, error: 'Open inside Telegram to access Earn Hub' });
    const tgId = Number(tgUser.id);

    if (action === 'get_state') {
      const [{ data: u }, { data: withdrawals }, { data: credits }, { data: cfg }] = await Promise.all([
        db.from('users').select('offer_points, points, usdt').eq('telegram_id', tgId).maybeSingle(),
        db.from('offer_withdrawals').select('*').eq('telegram_id', tgId).order('id', { ascending: false }).limit(30),
        db.from('offer_credits').select('*').eq('telegram_id', tgId).order('id', { ascending: false }).limit(20),
        db.from('offer_hub_config').select('*').eq('id', 1).maybeSingle(),
      ]);
      return res.status(200).json({
        ok: true,
        tg_id: tgId,
        offer_points: Number(u?.offer_points || 0),
        mining_points: Number(u?.points || 0),
        withdrawals: withdrawals || [],
        credits: credits || [],
        survey_url: cfg?.survey_url || '',
        min_hnr: 2000,
        rate: 2000,
      });
    }

    if (action === 'request_withdraw') {
      const { hnr, wallet } = body;
      const { data, error } = await db.rpc('request_offer_withdrawal', {
        p_tg_id: tgId,
        p_hnr: Number(hnr),
        p_wallet: String(wallet || '').trim(),
      });
      if (error || !data?.ok) {
        return res.status(400).json({ ok: false, error: error?.message || data?.error || 'Withdrawal failed' });
      }
      return res.status(200).json(data);
    }

    return res.status(400).json({ ok: false, error: 'Invalid action' });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
