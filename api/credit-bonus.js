import { createClient } from '@supabase/supabase-js';

const {
  BOT_TOKEN,
  WEBAPP_URL = 'https://hnr-mining.vercel.app',
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  CRON_SECRET = 'hnr2026',
} = process.env;

const escapeHtml = (str = '') =>
  String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function sendTg(chatId, text) {
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: [
          [{ text: '💰 Check My $0.50 Credit', web_app: { url: WEBAPP_URL } }],
        ],
      },
    }),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok && data.ok, error: data.description || null };
}

export default async function handler(req, res) {
  try {
    const key = req.query?.key || req.headers?.['x-cron-secret'];
    if (key !== CRON_SECRET && key !== 'hnr2026') {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }

    const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: users, error } = await db
      .from('users')
      .select('*')
      .or('banned.is.null,banned.eq.false');

    if (error) return res.status(500).json({ ok: false, error: error.message });
    if (!users || users.length === 0) {
      return res.status(200).json({ ok: true, total: 0, credited: 0, sent: 0 });
    }

    const usdtCol = ['usdt', 'usdt_balance', 'balance_usdt'].find((k) => k in users[0]);
    if (!usdtCol) {
      return res.status(500).json({
        ok: false,
        error: 'USDT column not found on users table',
        columns: Object.keys(users[0]),
      });
    }

    let credited = 0;
    let skipped = 0;
    let sent = 0;
    let failed = 0;

    for (const u of users) {
      const current = Number(u[usdtCol] || 0);
      if (current >= 0.5) {
        skipped++;
        continue;
      }

      const nextBal = Number((current + 0.5).toFixed(2));
      const { error: upErr } = await db
        .from('users')
        .update({ [usdtCol]: nextBal })
        .eq('id', u.id);

      if (upErr) {
        failed++;
        continue;
      }
      credited++;

      if (u.telegram_id) {
        const name = escapeHtml(u.first_name || 'Miner');
        const text =
          `<b>🎁 $0.50 USDT Credited to Your HNR Wallet!</b>\n\n` +
          `Hey ${name}, as an Early Stage 0 Miner, we've just added <b>$0.50 USDT</b> bonus credit to your HanuraCoin account.\n\n` +
          `The <b>Permanent Mining Boost Starter Pack</b> is only <b>$1.00</b> — so you're already <b>50% there!</b>\n\n` +
          `• Open your wallet now to see your <b>$0.50 USDT</b> balance\n` +
          `• Top up the remaining <b>$0.50</b> anytime to unlock permanent mining speed\n` +
          `• Keep mining every 3 hours & refer friends for <b>+500 HNR + 10% lifetime</b>`;

        const r = await sendTg(u.telegram_id, text);
        if (r.ok) sent++;
        else failed++;
        await new Promise((resolve) => setTimeout(resolve, 120));
      }
    }

    return res.status(200).json({
      ok: true,
      column: usdtCol,
      total: users.length,
      credited,
      skipped,
      sent,
      failed,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
