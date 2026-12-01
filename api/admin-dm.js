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
    const { pw, telegram_id, text, btnText = 'Open HNR Miner' } = req.body || {};

    if (!pw || !telegram_id || !String(text || '').trim()) {
      return res.status(400).json({ ok: false, error: 'Missing required fields' });
    }

    const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: valid, error: authErr } = await db.rpc('verify_admin_password', { pw });
    if (authErr || !valid) {
      return res.status(401).json({ ok: false, error: 'Unauthorized admin password' });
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
