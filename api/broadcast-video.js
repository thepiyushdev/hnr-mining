import { createClient } from '@supabase/supabase-js';

const {
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  BOT_TOKEN,
  WEBAPP_URL = 'https://hnr-mining.vercel.app',
} = process.env;

const BUCKET = 'broadcasts';

const DEFAULT_CAPTION = `🎬 <b>HanuraCoin Cash Mode — Full Video Tutorial!</b> 🚀

Is video mein dekho kaise aap <b>Super Offers</b>, <b>Mega Offer</b> aur <b>Offerwalls</b> complete karke roz <b>Real Cash</b> kama sakte hain:

• <b>1,000 Cash Coins = ₹50 INR</b>
• <b>2,000 Cash Coins = ₹100 / $1 USDT</b>
• Instant Withdraw via <b>UPI, Play Store Code &amp; BEP-20 USDT</b>

Neeche button dabao, Cash Mode open karo aur abhi earning start karo! 👇🔥`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const { action, pw } = body;

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !BOT_TOKEN) {
      return res.status(500).json({ ok: false, error: 'Server env vars missing on Vercel' });
    }
    if (!pw) return res.status(401).json({ ok: false, error: 'Missing admin password' });

    const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: valid } = await db.rpc('verify_admin_password', { pw });
    if (!valid) return res.status(401).json({ ok: false, error: 'Wrong admin password' });

    const isPhoto = body.media_type === 'photo';
    const endpoint = isPhoto ? 'sendPhoto' : 'sendVideo';
    const caption = String(body.caption || DEFAULT_CAPTION);
    const btnText = String(body.btn_text || '💸 Open Cash Mode');
    const replyMarkup = {
      inline_keyboard: [[{ text: btnText, web_app: { url: WEBAPP_URL } }]],
    };

    if (action === 'get_upload_url') {
      await db.storage.createBucket(BUCKET, { public: true }).catch(() => {});
      const ext = isPhoto ? (String(body.ext || 'jpg').replace(/[^a-z0-9]/gi, '') || 'jpg') : 'mp4';
      const filePath = `hnr_bc_${Date.now()}.${ext}`;
      const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(filePath);
      if (error || !data?.signedUrl) {
        return res.status(500).json({ ok: false, error: error?.message || 'Could not create upload URL' });
      }
      const { data: pub } = db.storage.from(BUCKET).getPublicUrl(filePath);
      return res.status(200).json({ ok: true, signedUrl: data.signedUrl, publicUrl: pub.publicUrl, filePath });
    }

    if (action === 'send_preview') {
      const adminId = String(body.admin_id || '').trim();
      const publicUrl = String(body.public_url || '').trim();
      const filePath = String(body.file_path || '').trim();
      if (!/^\d+$/.test(adminId) || !publicUrl.startsWith('http')) {
        return res.status(400).json({ ok: false, error: 'Invalid admin_id or public_url' });
      }

      const payload = isPhoto
        ? { chat_id: adminId, photo: publicUrl, caption, parse_mode: 'HTML', reply_markup: replyMarkup }
        : { chat_id: adminId, video: publicUrl, caption, parse_mode: 'HTML', supports_streaming: true, reply_markup: replyMarkup };

      const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const j = await r.json();

      if (filePath) await db.storage.from(BUCKET).remove([filePath]).catch(() => {});

      const fileId = isPhoto
        ? j.result?.photo?.[j.result.photo.length - 1]?.file_id
        : j.result?.video?.file_id;

      if (!j.ok || !fileId) {
        return res.status(400).json({ ok: false, error: j.description || 'Telegram upload failed' });
      }

      const { count } = await db
        .from('users')
        .select('id', { count: 'exact', head: true })
        .not('telegram_id', 'is', null);

      return res.status(200).json({ ok: true, file_id: fileId, total_users: Number(count || 0) });
    }

    if (action === 'send_batch') {
      const fileId = String(body.file_id || '').trim();
      const offset = Math.max(0, Number(body.offset || 0));
      const limit = Math.min(25, Math.max(1, Number(body.limit || 20)));
      if (!fileId) return res.status(400).json({ ok: false, error: 'Missing file_id' });

      const { data: rows, error } = await db
        .from('users')
        .select('telegram_id')
        .not('telegram_id', 'is', null)
        .order('id', { ascending: true })
        .range(offset, offset + limit - 1);

      if (error) return res.status(500).json({ ok: false, error: error.message });
      if (!rows || rows.length === 0) {
        return res.status(200).json({ ok: true, fetched: 0, sent: 0, failed: 0, done: true });
      }

      let sent = 0;
      let failed = 0;
      for (const row of rows) {
        const chatId = String(row.telegram_id || '').trim();
        if (!chatId) continue;

        const payload = isPhoto
          ? { chat_id: chatId, photo: fileId, caption, parse_mode: 'HTML', reply_markup: replyMarkup }
          : { chat_id: chatId, video: fileId, caption, parse_mode: 'HTML', supports_streaming: true, reply_markup: replyMarkup };

        try {
          let r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          let j = await r.json();

          if (!j.ok && j.error_code === 429 && j.parameters?.retry_after) {
            await sleep((Number(j.parameters.retry_after) + 1) * 1000);
            r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${endpoint}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            });
            j = await r.json();
          }
          if (j.ok) sent++;
          else failed++;
        } catch {
          failed++;
        }
        await sleep(50);
      }

      return res.status(200).json({ ok: true, fetched: rows.length, sent, failed, done: rows.length < limit });
    }

    return res.status(400).json({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
