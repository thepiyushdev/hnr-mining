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
          [{ text: '👥 Invite Friends & Win USDT', web_app: { url: WEBAPP_URL } }],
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
      .select('telegram_id, first_name, banned')
      .or('banned.is.null,banned.eq.false');

    if (error) return res.status(500).json({ ok: false, error: error.message });

    const targets = (users || []).filter((u) => u.telegram_id);
    let sent = 0;
    let failed = 0;

    for (let i = 0; i < targets.length; i += 5) {
      const batch = targets.slice(i, i + 5);
      const results = await Promise.all(
        batch.map((u) => {
          const name = escapeHtml(u.first_name || 'Miner');
          const text =
            `<b>🔥 48-Hour Referral Sprint is LIVE!</b>\n\n` +
            `Hey ${name}, want extra USDT in your HNR Wallet? Top 3 referrers over the next 48 hours win instant USDT Boost Credit:\n\n` +
            `🥇 <b>1st Place:</b> $2.00 USDT\n` +
            `🥈 <b>2nd Place:</b> $1.00 USDT\n` +
            `🥉 <b>3rd Place:</b> $0.50 USDT\n` +
            `<i>(Minimum 5 verified referrals to qualify)</i>\n\n` +
            `Plus, every verified friend still gives you <b>+500 HNR instant + 10% Lifetime Commission</b>!\n\n` +
            `Open your Refer tab, copy your invite link, and start climbing now 👇`;
          return sendTg(u.telegram_id, text);
        })
      );
      for (const r of results) {
        if (r.ok) sent++;
        else failed++;
      }
      if (i + 5 < targets.length) {
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
    }

    return res.status(200).json({ ok: true, total: targets.length, sent, failed });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
