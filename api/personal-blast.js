const {
  BOT_TOKEN,
  WEBAPP_URL = 'https://hnr-mining.vercel.app',
  CRON_SECRET = 'hnr2026',
} = process.env;

const TARGETS = [
  // Group 1: 0 pts, mining not started
  { id: 5801640435, name: 'Suspicious_Zx', type: 'zero' },
  { id: 6489584637, name: 'R4yvon', type: 'zero' },
  { id: 8610737333, name: 'Miner', type: 'zero' },
  { id: 786721851,  name: 'Rameez', type: 'zero' },
  { id: 5523855786, name: 'Preet', type: 'zero' },
  { id: 6819498183, name: 'Vivek', type: 'zero' },
  { id: 5755136834, name: 'Sannam', type: 'zero' },
  { id: 8389613290, name: 'BOOLGEBRA', type: 'zero' },
  { id: 8442165506, name: 'Mar19', type: 'zero' },
  { id: 557854405,  name: 'Vikrant', type: 'zero' },
  { id: 7513255287, name: 'Legend', type: 'zero' },
  { id: 7431033584, name: 'Manu', type: 'zero' },

  // Group 2: Already have points -> push mining + referrals
  { id: 7128621981, name: 'MRTOM2007', pts: '1,250', type: 'points' },
  { id: 6839191683, name: 'a88740', pts: '1,250', type: 'points' },
  { id: 7456084056, name: 'Reh823an', pts: '50', type: 'points' },
  { id: 7944728261, name: 'Owner', pts: '2,086', type: 'points' },

  // Group 3: Atul Sharma special
  { id: 8626466831, name: 'Atul Sharma', pts: '1,586', type: 'atul' },
];

function buildMessage(u) {
  if (u.type === 'atul') {
    return {
      btn: '👥 Open Refer Tab',
      text:
        `<b>Dear Admin Atul Sharma, please refer more people 😂</b>\n\n` +
        `You already have <b>${u.pts} HNR</b> mined and <b>0 referrals</b> so far — time to drop your referral link and bring the squad in!\n\n` +
        `Remember: <b>+500 HNR</b> per verified friend + <b>10% Lifetime Commission</b> 🚀`,
    };
  }

  if (u.type === 'points') {
    return {
      btn: '🚀 Mine & Invite Friends',
      text:
        `<b>Hey ${u.name}, great start on HanuraCoin ($HNR)!</b>\n\n` +
        `You already have <b>${u.pts} HNR Points</b> in your balance, and you are early in <b>Halving Stage 0</b>.\n\n` +
        `The <b>$HNR Airdrop is confirmed</b> (targeting Q1 2027 launch) — don't leave your balance idle:\n` +
        `• Start & claim your 3-hour mining sessions regularly\n` +
        `• Invite your friends — right now you have <b>0 referrals</b>\n\n` +
        `<b>Why referrals matter most:</b>\n` +
        `🔥 <b>+500 HNR</b> instant bonus for every verified friend\n` +
        `💎 <b>10% Lifetime Commission</b> from everything they mine\n\n` +
        `Just 10 active friends = <b>+5,000 HNR bonus</b> plus passive HNR every single day. Open the <b>Refer</b> tab, copy your link, and share it with your friends today!`,
    };
  }

  return {
    btn: '⛏️ Start Mining & Refer',
    text:
      `<b>Hey ${u.name}, your HanuraCoin ($HNR) miner is waiting!</b>\n\n` +
      `We noticed you joined the bot but haven't started mining yet.\n\n` +
      `This is <b>NOT a waste of time</b> — the <b>$HNR Airdrop is confirmed</b> (Q1 2027 launch roadmap), and we are currently in <b>Stage 0</b> with the highest free base mining rate before halving.\n\n` +
      `• <b>100% Free:</b> Tap Start once every 3 hours (takes 5 seconds)\n` +
      `• <b>7-Day Check-in:</b> Earn up to 1,700 HNR weekly\n` +
      `• <b>Refer & Earn:</b> Get <b>+500 HNR</b> per verified friend + <b>10% Lifetime Commission</b>\n\n` +
      `Early miners always get the biggest airdrop share. Tap below to start your first session and invite your friends!`,
  };
}

async function sendTg(chatId, text, btnText) {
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
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok && data.ok, error: data.description || null };
}

export default async function handler(req, res) {
  const key = req.query?.key || req.headers?.['x-cron-secret'];
  if (key !== CRON_SECRET && key !== 'hnr2026') {
    return res.status(401).json({ ok: false, error: 'Unauthorized' });
  }

  let sent = 0;
  let failed = 0;
  const details = [];

  for (const u of TARGETS) {
    const { text, btn } = buildMessage(u);
    const r = await sendTg(u.id, text, btn);
    if (r.ok) sent++;
    else failed++;
    details.push({ name: u.name, type: u.type, ok: r.ok, error: r.error });
    await new Promise((resolve) => setTimeout(resolve, 120));
  }

  return res.status(200).json({ ok: true, total: TARGETS.length, sent, failed, details });
}
