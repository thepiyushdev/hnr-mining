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

async function sendTg(chatId, text, btnText = 'Launch HNR Miner') {
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: [[{ text: btnText, web_app: { url: WEBAPP_URL } }]],
      },
    }),
  });
  return res.ok;
}

async function sendInBatches(items, fn, batchSize = 20) {
  let sent = 0;
  let failed = 0;
  for (let i = 0; i < items.length; i += batchSize) {
    const chunk = items.slice(i, i + batchSize);
    const results = await Promise.all(chunk.map(fn));
    for (const ok of results) {
      if (ok) sent++;
      else failed++;
    }
    if (i + batchSize < items.length) {
      await new Promise((r) => setTimeout(r, 150));
    }
  }
  return { sent, failed };
}

export default async function handler(req, res) {
  try {
    const q = req.query || {};
    const key = q.key || req.headers?.['x-cron-secret'];
    if (key !== CRON_SECRET && key !== 'hnr2026') {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }

    const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const nowIso = new Date().toISOString();

    // MODE 1: Instant reminder to all active users right now (?mode=now)
    if (q.mode === 'now') {
      const [{ data: users, error: uErr }, { data: readySessions }] = await Promise.all([
        db
          .from('users')
          .select('id, telegram_id, first_name, banned')
          .not('telegram_id', 'is', null)
          .or('banned.is.null,banned.eq.false'),
        db
          .from('mining_sessions')
          .select('id, user_id')
          .eq('claimed', false)
          .lte('ends_at', nowIso),
      ]);

      if (uErr) return res.status(500).json({ ok: false, error: uErr.message });

      const readyUserIds = new Set((readySessions || []).map((s) => s.user_id));
      const readySessionIds = (readySessions || []).map((s) => s.id);

      const { sent, failed } = await sendInBatches(users || [], async (u) => {
        const name = escapeHtml(u.first_name || 'Miner');
        const isReady = readyUserIds.has(u.id);
        const text = isReady
          ? `<b>Your HNR Mining Reward is Ready!</b>\n\nHi ${name}, your 3-hour HanuraCoin ($HNR) session is complete.\n\nClaim your points now and start your next 3-hour cycle before losing mining time.`
          : `<b>HanuraCoin ($HNR) Mining Reminder</b>\n\nHi ${name}, Stage 0 high-speed mining is live.\n\n• Start or claim your 3-hour mining session\n• Claim your 7-Day Check-in streak bonus\n• Complete daily tasks & climb the Top 10 leaderboard`;
        const btn = isReady ? 'Claim HNR Now' : 'Open HNR Miner';
        return sendTg(u.telegram_id, text, btn);
      });

      if (readySessionIds.length) {
        await db.from('mining_sessions').update({ notified: true }).in('id', readySessionIds);
      }

      return res.status(200).json({
        ok: true,
        mode: 'now',
        total: (users || []).length,
        sent,
        failed,
      });
    }

    // MODE 2 (Default): Automatic 3-hour session completion check
    const { data: sessions, error: sErr } = await db
      .from('mining_sessions')
      .select('id, user_id')
      .eq('claimed', false)
      .eq('notified', false)
      .lte('ends_at', nowIso)
      .limit(100);

    if (sErr) return res.status(500).json({ ok: false, error: sErr.message });
    if (!sessions || sessions.length === 0) {
      return res.status(200).json({ ok: true, mode: 'cron', due: 0, sent: 0 });
    }

    const userIds = [...new Set(sessions.map((s) => s.user_id))];
    const { data: users } = await db
      .from('users')
      .select('id, telegram_id, first_name, banned')
      .in('id', userIds);

    const userMap = new Map((users || []).map((u) => [u.id, u]));

    const { sent, failed } = await sendInBatches(sessions, async (s) => {
      const u = userMap.get(s.user_id);
      if (!u || !u.telegram_id || u.banned) return false;
      const name = escapeHtml(u.first_name || 'Miner');
      const text =
        `<b>3-Hour Mining Session Complete!</b>\n\n` +
        `Hi ${name}, your HanuraCoin ($HNR) mining cycle has finished and your reward is ready to claim.\n\n` +
        `Tap below to claim your HNR and restart your miner.`;
      return sendTg(u.telegram_id, text, 'Claim HNR Now');
    });

    const sessionIds = sessions.map((s) => s.id);
    await db.from('mining_sessions').update({ notified: true }).in('id', sessionIds);

    return res.status(200).json({
      ok: true,
      mode: 'cron',
      due: sessions.length,
      sent,
      failed,
    });
  } catch (err) {
    console.error('Notify error:', err);
    return res.status(500).json({ ok: false, error: err.message });
  }
}
