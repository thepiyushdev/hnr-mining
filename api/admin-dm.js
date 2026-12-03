import { createClient } from '@supabase/supabase-js';

const {
  BOT_TOKEN,
  WEBAPP_URL = 'https://hnr-mining.vercel.app',
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
} = process.env;

const escapeHtml = (str = '') =>
  String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const { pw, action, telegram_id, text, btnText = 'Open HNR Miner' } = req.body || {};

    if (!pw) {
      return res.status(400).json({ ok: false, error: 'Missing admin password' });
    }

    const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: valid, error: authErr } = await db.rpc('verify_admin_password', { pw });
    if (authErr || !valid) {
      return res.status(401).json({ ok: false, error: 'Unauthorized admin password' });
    }

    if (action === 'list_users') {
      const all = [];
      let from = 0;
      const step = 1000;
      while (true) {
        const { data, error } = await db
          .from('users')
          .select('telegram_id, first_name, username, banned')
          .or('banned.is.null,banned.eq.false')
          .not('telegram_id', 'is', null)
          .order('created_at', { ascending: false })
          .range(from, from + step - 1);
        if (error) return res.status(500).json({ ok: false, error: error.message });
        if (!data || data.length === 0) break;
        all.push(...data);
        if (data.length < step) break;
        from += step;
      }
      return res.status(200).json({ ok: true, users: all });
    }

    if (!telegram_id || !String(text || '').trim()) {
      return res.status(400).json({ ok: false, error: 'Missing required fields' });
    }

    const lines = String(text).trim().split('\n');
    const formatted = lines
      .map((line, i) => (i === 0 ? `<b>${escapeHtml(line)}</b>` : escapeHtml(line)))
      .join('\n');

    const tgRes = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: telegram_id,
        text: formatted,
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [[{ text: String(btnText || 'Open HNR Miner'), web_app: { url: WEBAPP_URL } }]],
        },
      }),
    });

    const data = await tgRes.json().catch(() => ({}));
    if (!tgRes.ok || !data.ok) {
      return res.status(400).json({ ok: false, error: data.description || 'Telegram send failed' });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
