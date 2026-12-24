import jpeg from 'jpeg-js';

const BOT_TOKEN = process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '';
const DP_SIG = [[253,253,250],[251,243,219],[253,253,251],[237,218,168],[241,227,157],[239,219,155],[243,233,217],[252,252,252],[250,243,227],[232,174,50],[244,239,167],[243,236,205],[201,159,121],[184,132,32],[218,173,80],[249,247,241],[249,243,218],[158,196,77],[165,245,16],[164,164,88],[215,177,136],[121,146,10],[138,144,15],[227,198,140],[249,231,172],[140,150,35],[135,206,19],[115,165,54],[123,147,49],[122,175,17],[135,155,55],[243,232,203],[243,224,197],[130,122,38],[75,137,19],[75,110,25],[73,97,16],[64,117,15],[125,127,57],[245,218,143],[249,235,149],[232,186,30],[155,219,9],[102,94,39],[127,106,49],[124,222,9],[113,165,31],[243,221,188],[239,217,179],[208,140,20],[122,117,18],[177,151,76],[201,179,89],[66,102,7],[136,113,24],[244,225,179],[248,248,248],[209,200,196],[187,173,165],[219,209,203],[222,212,206],[197,178,166],[226,212,196],[248,245,242]];

const TASKS = {
  dp: { reward: 500, label: 'HanuraCoin Profile DP' },
  name: { reward: 300, label: 'HanuraCoin in Last Name' },
  bio: { reward: 500, label: 'Referral Link in Bio' },
};

const todayUtc = () => new Date().toISOString().slice(0, 10);

async function tgApi(method, params = {}) {
  const qs = new URLSearchParams(params).toString();
  const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}${qs ? '?' + qs : ''}`);
  return r.json();
}

function grid8x8FromRgba(data, w, h) {
  const grid = [];
  for (let gy = 0; gy < 8; gy++) {
    for (let gx = 0; gx < 8; gx++) {
      const x0 = Math.floor((gx * w) / 8), x1 = Math.max(x0 + 1, Math.floor(((gx + 1) * w) / 8));
      const y0 = Math.floor((gy * h) / 8), y1 = Math.max(y0 + 1, Math.floor(((gy + 1) * h) / 8));
      let r = 0, g = 0, b = 0, cnt = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const off = (y * w + x) * 4;
          r += data[off]; g += data[off + 1]; b += data[off + 2]; cnt++;
        }
      }
      grid.push([r / cnt, g / cnt, b / cnt]);
    }
  }
  return grid;
}

function dpMatchDiff(userGrid, refGrid) {
  // Compare inner 6x6 cells (ignores circular crop corners)
  let sum = 0, cells = 0;
  for (let y = 1; y <= 6; y++) {
    for (let x = 1; x <= 6; x++) {
      const idx = y * 8 + x;
      const u = userGrid[idx], r = refGrid[idx];
      sum += (Math.abs(u[0] - r[0]) + Math.abs(u[1] - r[1]) + Math.abs(u[2] - r[2])) / 3;
      cells++;
    }
  }
  return sum / cells;
}

async function verifyDp(tgId) {
  const photos = await tgApi('getUserProfilePhotos', { user_id: String(tgId), limit: '1' });
  if (!photos?.ok || !photos.result?.total_count || !photos.result?.photos?.[0]?.length) {
    return {
      ok: false,
      error: 'Profile photo not visible. Set the official HanuraCoin DP and set Telegram Privacy -> Profile Photos to "Everybody".',
    };
  }
  if (!Array.isArray(DP_SIG) || DP_SIG.length !== 64) {
    return { ok: true, meta: { mode: 'presence' } };
  }
  const sizes = photos.result.photos[0];
  const small = sizes[0];
  const fileInfo = await tgApi('getFile', { file_id: small.file_id });
  const filePath = fileInfo?.result?.file_path;
  if (!fileInfo?.ok || !filePath) {
    return { ok: false, error: 'Could not read your Telegram profile photo. Try again.' };
  }
  const imgRes = await fetch(`https://api.telegram.org/file/bot${BOT_TOKEN}/${filePath}`);
  if (!imgRes.ok) return { ok: false, error: 'Could not download profile photo for verification.' };
  const arrBuf = await imgRes.arrayBuffer();
  const decoded = jpeg.decode(new Uint8Array(arrBuf), { useTArray: true });
  const uGrid = grid8x8FromRgba(decoded.data, decoded.width, decoded.height);
  const diff = dpMatchDiff(uGrid, DP_SIG);
  if (diff > 48) {
    return {
      ok: false,
      error: 'Official HanuraCoin DP not detected on your profile. Save the official DP from here, set it as your main Telegram photo, and tap Claim again.',
    };
  }
  return { ok: true, meta: { diff: Math.round(diff) } };
}

export async function handleProfileTask({ action, body, tgId, db, res }) {
  if (!BOT_TOKEN) return res.status(500).json({ ok: false, error: 'BOT_TOKEN missing on server' });
  const today = todayUtc();

  const { data: uRow } = await db
    .from('users')
    .select('id, telegram_id, points, ref_code')
    .eq('telegram_id', tgId)
    .maybeSingle();

  if (!uRow) return res.status(404).json({ ok: false, error: 'User profile not found' });

  const refCode = String(uRow.ref_code || tgId).trim();
  const me = await tgApi('getMe').catch(() => null);
  const botUsername = me?.result?.username || 'HNRCOIN_bot';
  const refLink = `https://t.me/${botUsername}?start=${refCode}`;

  if (action === 'profile_tasks_status') {
    const { data: rows } = await db
      .from('profile_task_claims')
      .select('task_key, created_at')
      .eq('telegram_id', tgId)
      .eq('claim_date', today);

    const claimed = { dp: false, name: false, bio: false };
    for (const r of rows || []) claimed[r.task_key] = true;

    return res.status(200).json({
      ok: true,
      today,
      claimed,
      ref_link: refLink,
      ref_code: refCode,
      bot_username: botUsername,
    });
  }

  if (action === 'claim_profile_task') {
    const taskKey = String(body?.task_key || '').trim();
    const cfg = TASKS[taskKey];
    if (!cfg) return res.status(400).json({ ok: false, error: 'Invalid profile task' });

    const { data: existing } = await db
      .from('profile_task_claims')
      .select('id')
      .eq('telegram_id', tgId)
      .eq('task_key', taskKey)
      .eq('claim_date', today)
      .maybeSingle();

    if (existing) {
      return res.status(400).json({ ok: false, error: 'Already claimed today! Come back after 00:00 UTC.' });
    }

    let meta = {};
    if (taskKey === 'dp') {
      const v = await verifyDp(tgId);
      if (!v.ok) return res.status(400).json({ ok: false, error: v.error });
      meta = v.meta || {};
    } else {
      const chatRes = await tgApi('getChat', { chat_id: String(tgId) });
      if (!chatRes?.ok || !chatRes.result) {
        return res.status(400).json({ ok: false, error: 'Could not read your Telegram profile. Make sure you started the bot.' });
      }
      const chat = chatRes.result;
      if (taskKey === 'name') {
        const lastName = String(chat.last_name || '');
        const cleanLast = lastName.toLowerCase().replace(/\s+/g, '');
        if (!cleanLast.includes('hanuracoin')) {
          return res.status(400).json({
            ok: false,
            error: 'Add "HanuraCoin" in your Telegram Last Name first. Keep it active to claim daily!',
          });
        }
        meta = { last_name: lastName };
      } else if (taskKey === 'bio') {
        const bio = String(chat.bio || '');
        const lowBio = bio.toLowerCase();
        const hasBot = lowBio.includes(`t.me/${botUsername.toLowerCase()}`) || lowBio.includes(`@${botUsername.toLowerCase()}`);
        const hasRef = lowBio.includes(refCode.toLowerCase());
        if (!bio.trim()) {
          return res.status(400).json({
            ok: false,
            error: 'Your Telegram Bio is empty or hidden. Add your referral link in Bio & set Privacy -> Bio to "Everybody".',
          });
        }
        if (!hasBot || !hasRef) {
          return res.status(400).json({
            ok: false,
            error: `Your exact referral link (${refLink}) was not found in your Telegram Bio.`,
          });
        }
        meta = { bio_len: bio.length };
      }
    }

    const { error: insErr } = await db.from('profile_task_claims').insert({
      telegram_id: tgId,
      task_key: taskKey,
      claim_date: today,
      reward: cfg.reward,
      meta,
    });

    if (insErr) {
      if (insErr.code === '23505') {
        return res.status(400).json({ ok: false, error: 'Already claimed today!' });
      }
      return res.status(500).json({ ok: false, error: insErr.message });
    }

    const nextPts = Number(uRow.points || 0) + cfg.reward;
    const { error: updErr } = await db.from('users').update({ points: nextPts }).eq('id', uRow.id);
    if (updErr) return res.status(500).json({ ok: false, error: updErr.message });

    return res.status(200).json({
      ok: true,
      task_key: taskKey,
      reward: cfg.reward,
      points: nextPts,
    });
  }

  return res.status(400).json({ ok: false, error: 'Unknown profile task action' });
}
