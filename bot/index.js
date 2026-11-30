import 'dotenv/config';
import { Bot, InlineKeyboard } from 'grammy';
import { createClient } from '@supabase/supabase-js';

const { BOT_TOKEN, BOT_USERNAME, WEBAPP_URL, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
const GROUP_URL = "https://t.me/hanuracoin";

const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
const bot = new Bot(BOT_TOKEN);

const kb = (refLink) => {
  const k = new InlineKeyboard()
    .webApp("⛏️ Launch HNR Miner", WEBAPP_URL)
    .row()
    .url("📢 Join Official Group", GROUP_URL);
  if (refLink) {
    k.url(
      "👥 Invite Friends",
      `https://t.me/share/url?url=${encodeURIComponent(refLink)}&text=${encodeURIComponent("🚀 Mine HanuraCoin (HNR) for free on Telegram! Tap to start:")}`
    );
  }
  return k;
};

async function getUser(from, ref) {
  let { data: u } = await db.from('users').select('*').eq('telegram_id', from.id).maybeSingle();
  if (!u) {
    await db.auth.admin.createUser({
      email: `tg${from.id}@telegram.hnr`,
      email_confirm: true,
      user_metadata: {
        telegram_id: String(from.id),
        username: from.username ?? null,
        first_name: from.first_name ?? null,
        ref: ref || null,
      },
    });
    ({ data: u } = await db.from('users').select('*').eq('telegram_id', from.id).maybeSingle());
  }
  return u;
}

bot.command("start", async (ctx) => {
  const referId = ctx.match || null;
  const user = await getUser(ctx.from, referId);
  const refCode = user?.referral_code || ctx.from.id;
  const refLink = `https://t.me/${BOT_USERNAME}?start=${refCode}`;

  const welcomeText = `🚀 <b>Welcome to HanuraCoin (HNR) Cloud Miner!</b> ⛏️

Start cloud mining BEP20-based <b>$HNR Points</b> right from Telegram — 100% free! Just tap once every 3 hours to keep earning.

📢 <b>OFFICIAL ANNOUNCEMENTS:</b>
Join our <b>Official Community Group</b> so you never miss important updates, airdrop snapshots, listing news, or bonus events!
👉 <a href="${GROUP_URL}">Join @hanuracoin</a>

👥 <b>INVITE FRIENDS &amp; FAMILY (REFER &amp; EARN):</b>
Share your referral link with friends and family to unlock massive rewards:
🔥 <b>+500 HNR Points</b> for every verified referral
💸 <b>10% Lifetime Commission</b> from their mining earnings

🎁 <b>Ready to mine?</b> Tap the button below to launch your miner now 👇`;

  await ctx.reply(welcomeText, {
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: kb(refLink),
  });
});

bot.command("balance", async (ctx) => {
  const user = await getUser(ctx.from, null);
  await ctx.reply(
    `💰 <b>Your HanuraCoin Balance</b>\n\n🪙 HNR Points: <b>${Number(user?.points || 0).toFixed(2)}</b>\n💵 USDT Balance: <b>$${Number(user?.usdt || 0).toFixed(2)}</b>`,
    { parse_mode: "HTML", reply_markup: kb() }
  );
});

bot.command("refer", async (ctx) => {
  const user = await getUser(ctx.from, null);
  const refCode = user?.referral_code || ctx.from.id;
  const refLink = `https://t.me/${BOT_USERNAME}?start=${refCode}`;
  await ctx.reply(
    `👥 <b>Invite Friends &amp; Family!</b>\n\nEarn <b>+500 HNR Points</b> + <b>10% Lifetime Commission</b> for every verified friend who joins.\n\n🔗 <b>Your Referral Link:</b>\n<code>${refLink}</code>`,
    { parse_mode: "HTML", reply_markup: kb(refLink) }
  );
});

bot.catch((err) => console.error("Bot error:", err));
console.log("🚀 HanuraCoin Bot is running...");
bot.start();
