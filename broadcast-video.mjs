import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { createClient } from '@supabase/supabase-js';

// Load .env / .env.local automatically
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
  console.error('❌ Missing env vars! Run `vercel env pull .env.local` ya BOT_TOKEN, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY export karo.');
  process.exit(1);
}

// Caption (Max 1024 chars — chaaho toh edit kar lo)
const CAPTION = `🎬 <b>HanuraCoin Cash Mode — Full Video Tutorial!</b> 🚀

Is chhote se video mein dekho kaise aap <b>Super Offers</b>, <b>Mega Offer</b> aur <b>Offerwalls</b> complete karke roz <b>Real Cash</b> kama sakte hain:

• <b>1,000 Cash Coins = ₹50 INR</b>
• <b>2,000 Cash Coins = ₹100 / $1 USDT</b>
• Instant Withdraw via <b>UPI, Play Store Code &amp; BEP-20 USDT</b>

Neeche button dabao, Cash Mode open karo aur abhi earning start karo! 👇🔥`;

const REPLY_MARKUP = {
  inline_keyboard: [[{ text: '💸 Open Cash Mode', web_app: { url: WEBAPP_URL } }]],
};

// Auto-find Hnr_tutorial.mp4
const customPath = process.argv[2];
const searchPaths = [
  customPath,
  './Hnr_tutorial.mp4',
  path.join(process.env.HOME || '', 'storage/downloads/Hnr_tutorial.mp4'),
  path.join(process.env.HOME || '', 'storage/movies/Hnr_tutorial.mp4'),
  '/sdcard/Download/Hnr_tutorial.mp4',
  '/sdcard/Movies/Hnr_tutorial.mp4',
  '/sdcard/DCIM/Camera/Hnr_tutorial.mp4',
].filter(Boolean);

const videoPath = searchPaths.find((p) => fs.existsSync(p));
if (!videoPath) {
  console.error('❌ Hnr_tutorial.mp4 nahi mila! Video ko Download folder ya project folder mein rakho, ya exact path pass karo:\n   node broadcast-video.mjs /sdcard/Download/Hnr_tutorial.mp4');
  process.exit(1);
}

const sizeMB = fs.statSync(videoPath).size / (1024 * 1024);
if (sizeMB > 49.5) {
  console.error(`❌ Video ${sizeMB.toFixed(1)} MB ka hai. Telegram Bot API max 50 MB allow karta hai — pehle compress kar lo.`);
  process.exit(1);
}
console.log(`✅ Video mila: ${videoPath} (${sizeMB.toFixed(2)} MB)`);

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((res) => rl.question(q, (ans) => res(ans.trim())));

const adminId = await ask('👉 Apna Telegram ID daalo (pehle test preview tumhe aayega): ');
if (!/^\d+$/.test(adminId)) {
  console.error('❌ Valid numeric Telegram ID daalo.');
  rl.close();
  process.exit(1);
}

console.log('⏳ Video Telegram par upload ho raha hai (sirf 1 baar)...');
const form = new FormData();
form.append('chat_id', adminId);
form.append('caption', CAPTION);
form.append('parse_mode', 'HTML');
form.append('supports_streaming', 'true');
form.append('reply_markup', JSON.stringify(REPLY_MARKUP));
form.append('video', new Blob([fs.readFileSync(videoPath)], { type: 'video/mp4' }), path.basename(videoPath));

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
console.log(`✅ Test preview bhej diya! Telegram check kar lo.\n📦 file_id: ${fileId}`);

const confirm = await ask('🚀 Kya sabhi users ko broadcast start karein? (y/n): ');
rl.close();
if (confirm.toLowerCase() !== 'y') {
  console.log('🛑 Broadcast cancelled.');
  process.exit(0);
}

// Fetch ALL users with pagination (1000 per batch)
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
console.log(`👥 Total ${users.length} users mile. Broadcast shuru ho raha hai...`);

let sent = 0;
let failed = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

for (let i = 0; i < users.length; i++) {
  const chatId = users[i];
  const payload = {
    chat_id: chatId,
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

    // Handle Telegram rate-limit automatically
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
  await sleep(60); // ~16 msgs/sec (safe for Telegram limits)
}

console.log(`\n🎉 Broadcast Complete! Total Sent: ${sent}, Blocked/Failed: ${failed}`);
