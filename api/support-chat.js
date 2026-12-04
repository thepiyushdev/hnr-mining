import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

const {
  BOT_TOKEN,
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  ADMIN_TELEGRAM_ID,
  WEBAPP_URL = 'https://hnr-mining.vercel.app',
} = process.env;

const escapeHtml = (s = '') =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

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

export async function handleTelegramSupportReply(update) {
  const msg = update?.message;
  const replyTo = msg?.reply_to_message;
  if (!msg || !replyTo || !msg.text) return false;

  const replyText = replyTo.text || replyTo.caption || '';
  if (!replyText.includes('New Support Message')) return false;

  const chatId = String(msg.chat?.id || '');
  if (ADMIN_TELEGRAM_ID && chatId !== String(ADMIN_TELEGRAM_ID).trim()) return false;

  const match = replyText.match(/From:\s*(\d+)/);
  if (!match?.[1]) return false;

  const targetTgId = Number(match[1]);
  const adminReply = String(msg.text).trim();
  if (!targetTgId || !adminReply) return false;

  const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  await db.from('support_messages').insert({
    telegram_id: targetTgId,
    sender: 'admin',
    message: adminReply,
  });

  if (BOT_TOKEN) {
    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: targetTgId,
        text: `💬 <b>Support Reply:</b>\n\n${escapeHtml(adminReply)}`,
        parse_mode: 'HTML',
        reply_markup: { inline_keyboard: [[{ text: '💬 Open App', web_app: { url: WEBAPP_URL } }]] },
      }),
    }).catch(() => {});
  }
  return true;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    if (body.message) {
      await handleTelegramSupportReply(body);
      return res.status(200).json({ ok: true });
    }

    if (String(body.action || '').startsWith('admin_')) {
      if (!body.pw) return res.status(401).json({ ok: false, error: 'Missing password' });
      const { data: valid } = await db.rpc('verify_admin_password', { pw: body.pw });
      if (!valid) return res.status(401).json({ ok: false, error: 'Unauthorized' });

      if (body.action === 'admin_list') {
        const { data: msgs } = await db
          .from('support_messages')
          .select('*')
          .order('id', { ascending: false })
          .limit(300);

        const tgIds = [...new Set((msgs || []).map((m) => m.telegram_id))];
        const { data: users } = tgIds.length
          ? await db.from('users').select('telegram_id, username, first_name').in('telegram_id', tgIds)
          : { data: [] };

        const userMap = Object.fromEntries((users || []).map((u) => [u.telegram_id, u]));
        return res.status(200).json({ ok: true, messages: msgs || [], users: userMap });
      }

      if (body.action === 'admin_reply') {
        const targetTgId = Number(body.telegram_id || 0);
        const text = String(body.text || '').trim();
        if (!targetTgId || !text) return res.status(400).json({ ok: false, error: 'Missing fields' });

        await db.from('support_messages').insert({
          telegram_id: targetTgId,
          sender: 'admin',
          message: text,
        });

        if (BOT_TOKEN) {
          await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: targetTgId,
              text: `💬 <b>Support Reply:</b>\n\n${escapeHtml(text)}`,
              parse_mode: 'HTML',
              reply_markup: { inline_keyboard: [[{ text: '💬 Open App', web_app: { url: WEBAPP_URL } }]] },
            }),
          }).catch(() => {});
        }
        return res.status(200).json({ ok: true });
      }
    }

    const verified = verifyInitData(body.initData);
    const tgId = Number(verified?.id || body.telegram_id || 0);
    if (!tgId) return res.status(401).json({ ok: false, error: 'Open inside Telegram' });

    if (body.action === 'get_messages') {
      const { data } = await db
        .from('support_messages')
        .select('*')
        .eq('telegram_id', tgId)
        .order('id', { ascending: true })
        .limit(60);
      return res.status(200).json({ ok: true, messages: data || [] });
    }

    if (body.action === 'send_message') {
      const text = String(body.text || '').trim().slice(0, 1000);
      if (!text) return res.status(400).json({ ok: false, error: 'Type a message' });

      const { data: row, error } = await db
        .from('support_messages')
        .insert({ telegram_id: tgId, sender: 'user', message: text })
        .select('*')
        .single();

      if (error) return res.status(500).json({ ok: false, error: error.message });

      const adminId = String(ADMIN_TELEGRAM_ID || '').trim();
      if (BOT_TOKEN && adminId) {
        const uname = verified?.username ? `@${verified.username}` : (verified?.first_name || 'User');
        const adminMsg = `💬 <b>New Support Message</b>\nUser: ${escapeHtml(uname)}\nFrom: <code>${tgId}</code>\n\n${escapeHtml(text)}\n\n<i>Reply directly to this message in Telegram to answer.</i>`;
        await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: adminId,
            text: adminMsg,
            parse_mode: 'HTML',
          }),
        }).catch(() => {});
      }

      return res.status(200).json({ ok: true, message: row });
    }

    return res.status(400).json({ ok: false, error: 'Invalid action' });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
