import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { spawnSync } from 'child_process';

const API_URL = 'https://hnr-mining.vercel.app/api/broadcast-video';
const MEGA_CAPTION = fs.readFileSync(new URL('./mega_caption.txt', import.meta.url), 'utf8').trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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

function compressVideo(inputPath, outputPath, targetMB = 15, maxWidth = 720) {
  const duration = getDuration(inputPath);
  const audioKbps = 48;
  const totalKbps = Math.floor((targetMB * 8192) / Math.max(duration, 10));
  const maxVideoKbps = Math.max(160, Math.min(1200, totalKbps - audioKbps));

  console.log(`⚙️ Compressing (${Math.round(duration)}s video → target ≤${targetMB} MB @ ${maxVideoKbps}kbps)...`);
  const args = [
    '-y',
    '-i', inputPath,
    '-c:v', 'libx264',
    '-preset', 'ultrafast',
    '-crf', '29',
    '-maxrate', `${maxVideoKbps}k`,
    '-bufsize', `${maxVideoKbps * 2}k`,
    '-r', '20',
    '-vf', `scale=${maxWidth}:-2`,
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac',
    '-b:a', `${audioKbps}k`,
    '-movflags', '+faststart',
    outputPath,
  ];
  const r = spawnSync('ffmpeg', args, { stdio: 'inherit' });
  if (r.status !== 0 || !fs.existsSync(outputPath)) {
    console.error('❌ Compression failed.');
    process.exit(1);
  }
  return fs.statSync(outputPath).size / (1024 * 1024);
}

// 1. Prepare ≤18 MB video (Telegram URL upload limit is 20 MB)
const readyFile = './Hnr_tutorial_15mb.mp4';
let finalVideo = null;

if (fs.existsSync(readyFile) && fs.statSync(readyFile).size / (1024 * 1024) <= 18.5) {
  const mb = fs.statSync(readyFile).size / (1024 * 1024);
  console.log(`⚡ Compressed video already ready: ${readyFile} (${mb.toFixed(2)} MB)`);
  finalVideo = readyFile;
} else {
  const src = findVideo();
  if (!src) {
    console.error('❌ Hnr_tutorial.mp4 nahi mila! Pehle `termux-setup-storage` chalao ya exact path do:\n   node send-via-vercel.mjs /sdcard/Download/Hnr_tutorial.mp4');
    process.exit(1);
  }
  const origMB = fs.statSync(src).size / (1024 * 1024);
  console.log(`✅ Original video mila: ${src} (${origMB.toFixed(2)} MB)`);

  if (origMB <= 18.5) {
    finalVideo = src;
  } else {
    let outMB = compressVideo(src, readyFile, 15, 720);
    if (outMB > 18.5) {
      console.log(`⚠️ Size ${outMB.toFixed(1)} MB hai — 12 MB target par re-compress ho raha hai...`);
      outMB = compressVideo(src, readyFile, 12, 540);
    }
    console.log(`✅ Ready for upload: ${readyFile} (${outMB.toFixed(2)} MB)`);
    finalVideo = readyFile;
  }
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((res) => rl.question(q, (ans) => res(ans.trim())));

const pw = await ask('🔑 Apna /admin Password daalo: ');
const adminId = await ask('👉 Apna Telegram ID daalo (pehle test preview tumhe aayega): ');

if (!pw || !/^\d+$/.test(adminId)) {
  console.error('❌ Valid password aur numeric Telegram ID daalo.');
  rl.close();
  process.exit(1);
}

async function callApi(payload) {
  for (let attempt = 1; attempt <= 20; attempt++) {
    const r = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pw, ...payload }),
    });
    if (r.status === 404) {
      console.log(`⏳ Vercel deploy live hone ka wait (${attempt * 5}s)...`);
      await sleep(5000);
      continue;
    }
    const j = await r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` }));
    return j;
  }
  return { ok: false, error: 'Vercel deploy timeout — 30 sec baad dobara run karo' };
}

// 2. Get signed upload URL from Vercel
console.log('🌐 Vercel se upload link le rahe hain...');
const upInfo = await callApi({ action: 'get_upload_url' });
if (!upInfo.ok) {
  console.error('❌ Error:', upInfo.error);
  rl.close();
  process.exit(1);
}

// 3. Upload compressed video directly to Supabase Storage
console.log('⬆️ Video upload ho raha hai...');
const putRes = await fetch(upInfo.signedUrl, {
  method: 'PUT',
  headers: { 'Content-Type': 'video/mp4', 'x-upsert': 'true' },
  body: fs.readFileSync(finalVideo),
});
if (!putRes.ok) {
  const errTxt = await putRes.text().catch(() => putRes.statusText);
  console.error('❌ Storage upload failed:', errTxt);
  rl.close();
  process.exit(1);
}

// 4. Send preview to admin & get Telegram file_id
console.log('📲 Telegram par test preview bhej rahe hain...');
const prev = await callApi({
  action: 'send_preview',
  caption: MEGA_CAPTION,
  admin_id: adminId,
  public_url: upInfo.publicUrl,
  file_path: upInfo.filePath,
});
if (!prev.ok || !prev.file_id) {
  console.error('❌ Preview failed:', prev.error);
  rl.close();
  process.exit(1);
}

console.log(`✅ Preview bhej diya! Telegram check kar lo. (Total Users: ${prev.total_users})`);
const confirm = await ask('🚀 Sabhi users ko broadcast start karein? (y/n): ');
rl.close();
if (confirm.toLowerCase() !== 'y') {
  console.log('🛑 Broadcast cancelled.');
  process.exit(0);
}

// 5. Broadcast in batches of 20 users via Vercel
let offset = 0;
const limit = 20;
let totalSent = 0;
let totalFailed = 0;

while (true) {
  const res = await callApi({
    action: 'send_batch',
  caption: MEGA_CAPTION,
    file_id: prev.file_id,
    offset,
    limit,
  });
  if (!res.ok) {
    console.error(`❌ Batch offset ${offset} failed:`, res.error);
    break;
  }
  totalSent += Number(res.sent || 0);
  totalFailed += Number(res.failed || 0);
  offset += Number(res.fetched || 0);

  console.log(`📊 Processed: ${offset}/${prev.total_users || '?'} | ✅ Sent: ${totalSent} | ❌ Blocked/Failed: ${totalFailed}`);
  if (res.done || !res.fetched) break;
}

console.log(`\n🎉 Broadcast Complete! Total Sent: ${totalSent} | Blocked/Failed: ${totalFailed}`);
