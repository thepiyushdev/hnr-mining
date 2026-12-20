import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { spawnSync } from 'child_process';
import { createClient } from '@supabase/supabase-js';

// 1. Load .env.local / .env automatically
for (const envFile of ['.env.local', '.env']) {
  if (fs.existsSync(envFile)) {
    for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) {
        process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
      }
    }
  }
}

const {
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  BOT_TOKEN,
  WEBAPP_URL = 'https://hnr-mining.vercel.app',
} = process.env;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !BOT_TOKEN) {
  console.error('❌ Env vars missing! Pehle `vercel env pull .env.local` run karo.');
  process.exit(1);
}

const CAPTION = `🎬 <b>HanuraCoin Cash Mode — Full Video Tutorial!</b> 🚀

Is video mein dekho kaise aap <b>Super Offers</b>, <b>Mega Offer</b> aur <b>Offerwalls</b> complete karke roz <b>Real Cash</b> kama sakte hain:

• <b>1,000 Cash Coins = ₹50 INR</b>
• <b>2,000 Cash Coins = ₹100 / $1 USDT</b>
• Instant Withdraw via <b>UPI, Play Store Code &amp; BEP-20 USDT</b>

Neeche button dabao, Cash Mode open karo aur abhi earning start karo! 👇🔥`;

const REPLY_MARKUP = {
  inline_keyboard: [[{ text: '💸 Open Cash Mode', web_app: { url: WEBAPP_URL } }]],
};

// 2. Auto-locate Hnr_tutorial.mp4 anywhere on phone
function findVideo() {
  const custom = process.argv[2];
  const home = process.env.HOME || '';
  const quickPaths = [
    custom,
    './Hnr_tutorial.mp4',
    path.join(home, 'storage/downloads/Hnr_tutorial.mp4'),
    path.join(home, 'storage/movies/Hnr_tutorial.mp4'),
    path.join(home, 'storage/dcim/Hnr_tutorial.mp4'),
    '/sdcard/Download/Hnr_tutorial.mp4',
    '/sdcard/Movies/Hnr_tutorial.mp4',
    '/sdcard/DCIM/ScreenRecorder/Hnr_tutorial.mp4',
    '/sdcard/Movies/ScreenRecorder/Hnr_tutorial.mp4',
  ].filter(Boolean);

  for (const p of quickPaths) {
    if (fs.existsSync(p)) return p;
  }

  console.log('🔍 Phone storage mein Hnr_tutorial.mp4 search ho raha hai...');
  for (const root of [path.join(home, 'storage/shared'), '/sdcard', home]) {
    if (!fs.existsSync(root)) continue;
    const found = spawnSync('find', [root, '-maxdepth', '4', '-iname', 'hnr_tutorial.mp4'], {
      encoding: 'utf8',
    });
    const first = (found.stdout || '').split('\n').map((s) => s.trim()).find(Boolean);
    if (first && fs.existsSync(first)) return first;
  }
  return null;
}

function getDuration(filePath) {
  const res = spawnSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
    { encoding: 'utf8' }
  );
  const d = parseFloat((res.stdout || '').trim());
  return Number.isFinite(d) && d > 0 ? d : 180;
}

function compressToTarget(inputPath, outputPath, targetMB = 36) {
  const duration = getDuration(inputPath);
  const audioKbps = 64;
  const totalKbps = Math.floor((targetMB * 8192) / Math.max(duration, 10));
  const maxVideoKbps = Math.max(250, Math.min(1800, totalKbps - audioKbps));

  console.log(`⚙️ Auto-compressing (${Math.round(duration)}s video → target ≤${targetMB} MB @ max ${maxVideoKbps}kbps)...`);
  const args = [
    '-y',
    '-i', inputPath,
    '-c:v', 'libx264',
    '-preset', 'ultrafast',
    '-crf', '28',
    '-maxrate', `${maxVideoKbps}k`,
    '-bufsize', `${maxVideoKbps * 2}k`,
    '-r', '24',
    '-vf', 'scale=trunc(if(gt(iw,ih),min(1280,iw),min(720,iw))/2)*2:-2',
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac',
    '-b:a', `${audioKbps}k`,
    '-movflags', '+faststart',
    outputPath,
  ];
  const r = spawnSync('ffmpeg', args, { stdio: 'inherit' });
  if (r.status !== 0 || !fs.existsSync(outputPath)) {
    console.error('❌ Compression fail ho gaya.');
    process.exit(1);
  }
  return fs.statSync(outputPath).size / (1024 * 1024);
}

const readyFile = './Hnr_tutorial_ready.mp4';
let finalVideoPath = null;

// Reuse already compressed file if present & valid
if (fs.existsSync(readyFile) && fs.statSync(readyFile).size / (1024 * 1024) < 48) {
  const mb = fs.statSync(readyFile).size / (1024 * 1024);
  console.log(`⚡ Pehle se compressed video ready mila: ${readyFile} (${mb.toFixed(2)} MB)`);
  finalVideoPath = readyFile;
} else {
  const srcVideo = findVideo();
  if (!srcVideo) {
    console.error('❌ Hnr_tutorial.mp4 nahi mila! Pehle `termux-setup-storage` run karo ya exact path do:\n   node auto-broadcast.mjs /sdcard/Download/Hnr_tutorial.mp4');
    process.exit(1);
  }
  const origMB = fs.statSync(srcVideo).size / (1024 * 1024);
  console.log(`✅ Original video mila: ${srcVideo} (${origMB.toFixed(2)} MB)`);

  if (origMB <= 48) {
    finalVideoPath = srcVideo;
  } else {
    let outMB = compressToTarget(srcVideo, readyFile, 36);
    if (outMB > 48) {
      console.log(`⚠️ Abhi ${outMB.toFixed(1)} MB hai — thoda aur compress ho raha hai...`);
      outMB = compressToTarget(srcVideo, readyFile, 28);
    }
    console.log(`✅ Compressed ready: ${readyFile} (${outMB.toFixed(2)} MB)`);
    finalVideoPath = readyFile;
  }
}

// 3. Test preview to Admin Telegram ID
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((res) => rl.question(q, (ans) => res(ans.trim())));

const adminId = await ask('👉 Apna Telegram ID daalo (pehle preview tumhe aayega): ');
if (!/^\d+$/.test(adminId)) {
  console.error('❌ Valid numeric Telegram ID daalo.');
  rl.close();
  process.exit(1);
}

console.log('⏳ Video Telegram par sirf 1 baar upload ho raha hai...');
const form = new FormData();
form.append('chat_id', adminId);
form.append('caption', CAPTION);
form.append('parse_mode', 'HTML');
form.append('supports_streaming', 'true');
form.append('reply_markup', JSON.stringify(REPLY_MARKUP));
form.append('video', new Blob([fs.readFileSync(finalVideoPath)], { type: 'video/mp4' }), 'Hnr_tutorial.mp4');

const upRes = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendVideo`, {
  method: 'POST',
  body: form,
});
const upJson = await upRes.json();
if (!upJson.ok || !upJson.result?.video?.file_id) {
  console.error('❌ Upload failed:', upJson.description || upJson);
  rl.close();
  process.exit(1);
}

const fileId = upJson.result.video.file_id;
console.log(`✅ Preview bhej diya! Telegram check kar lo.`);

const confirm = await ask('🚀 Sabhi users ko broadcast start karein? (y/n): ');
rl.close();
if (confirm.toLowerCase() !== 'y') {
  console.log('🛑 Cancelled. (Compressed file saved hai, dobara run karoge toh instant upload hoga.)');
  process.exit(0);
}

// 4. Broadcast to all Supabase users via cached file_id (0 extra upload data)
const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
const idSet = new Set();
let from = 0;
const pageSize = 1000;

while (true) {
  const { data, error } = await db
    .from('users')
    .select('telegram_id')
    .not('telegram_id', 'is', null)
    .range(from, from + pageSize - 1);
  if (error) {
    console.error('❌ Supabase error:', error.message);
    process.exit(1);
  }
  if (!data || data.length === 0) break;
  for (const row of data) {
    if (row.telegram_id) idSet.add(String(row.telegram_id));
  }
  if (data.length < pageSize) break;
  from += pageSize;
}

const users = [...idSet];
console.log(`👥 Total ${users.length} users mile. Broadcast shuru...`);

let sent = 0;
let failed = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

for (let i = 0; i < users.length; i++) {
  const payload = {
    chat_id: users[i],
    video: fileId,
    caption: CAPTION,
    parse_mode: 'HTML',
    supports_streaming: 'true',
    reply_markup: REPLY_MARKUP,
  };

  try {
    let r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendVideo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    let j = await r.json();

    if (!j.ok && j.error_code === 429 && j.parameters?.retry_after) {
      const waitSec = Number(j.parameters.retry_after) + 1;
      console.log(`⏳ Rate limit — waiting ${waitSec}s...`);
      await sleep(waitSec * 1000);
      r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendVideo`, {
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

  if ((i + 1) % 25 === 0 || i + 1 === users.length) {
    console.log(`📊 Progress: ${i + 1}/${users.length} | ✅ Sent: ${sent} | ❌ Blocked/Failed: ${failed}`);
  }
  await sleep(60);
}

console.log(`\n🎉 Broadcast Complete! Total Sent: ${sent} | Blocked/Failed: ${failed}`);
