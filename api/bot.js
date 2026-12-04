import { handleTelegramSupportReply } from './support-chat.js';
import { createClient } from '@supabase/supabase-js';

const {
  BOT_TOKEN,
  BOT_USERNAME = 'HNRCOIN_bot',
  WEBAPP_URL = 'https://hnr-mining.vercel.app',
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
} = process.env;

const escapeHtml = (str = '') =>
  String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const kb = (refLink) => {
  const inline_keyboard = [
    [{ text: '⛏️ Launch HNR Miner', web_app: { url: WEBAPP_URL } }],
  ];
  if (refLink) {
    inline_keyboard.push([
      {
        text: '👥 Invite Friends',
        url: `https://t.me/share/url?url=${encodeURIComponent(refLink)}&text=${encodeURIComponent('🚀 Mine HanuraCoin (HNR) for free on Telegram! Tap to start:')}`,
      },
    ]);
  }
  return { inline_keyboard };
};

async function sendMessage(chat_id, text, reply_markup) {
  const payload = {
    chat_id,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
  };
  if (reply_markup) payload.reply_markup = reply_markup;

  await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

async function findReferrer(db, rawRef) {
  if (!rawRef) return null;
  const clean = String(rawRef).trim().replace(/^ref_/i, '');
  if (!clean) return null;

  let { data: referrer } = await db
    .from('users')
    .select('id, telegram_id, first_name, username, ref_code')
    .ilike('ref_code', clean)
    .maybeSingle();

  if (!referrer && /^\d+$/.test(clean)) {
    ({ data: referrer } = await db
      .from('users')
      .select('id, telegram_id, first_name, username, ref_code')
      .eq('telegram_id', Number(clean))
      .maybeSingle());
  }
  return referrer;
}

async function getUser(db, from, refCode) {
  let { data: u } = await db
    .from('users')
    .select('*')
    .eq('telegram_id', from.id)
    .maybeSingle();

  let isNew = false;

  if (!u) {
    isNew = true;
    const { error } = await db.auth.admin.createUser({
      email: `tg${from.id}@telegram.hnr`,
      email_confirm: true,
      user_metadata: {
        telegram_id: String(from.id),
        username: from.username ?? null,
        first_name: from.first_name ?? null,
        ref: refCode || null,
      },
    });
    if (error) console.error('createUser error:', error.message);

    ({ data: u } = await db
      .from('users')
      .select('*')
      .eq('telegram_id', from.id)
      .maybeSingle());
  }

  return { user: u, isNew };
}

async function originalBotHandler(req, res) {
  if (req.method !== 'POST') {
    return res.status(200).send('HanuraCoin 24/7 Bot Webhook Active 🚀');
  }

  try {
    const msg = req.body?.message;
    if (!msg || !msg.text || !msg.from) {
      return res.status(200).json({ ok: true });
    }

    const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const parts = msg.text.trim().split(/\s+/);
    const cmd = parts[0].split('@')[0].toLowerCase();
    const arg = parts[1] || null;

    if (cmd === '/start') {
      const referrer = arg ? await findReferrer(db, arg) : null;
      const validReferrer =
        referrer && String(referrer.telegram_id) !== String(msg.from.id)
          ? referrer
          : null;

      const { user, isNew } = await getUser(db, msg.from, validReferrer?.ref_code || null);
      const refCode = user?.ref_code || msg.from.id;
      const refLink = `https://t.me/${BOT_USERNAME}?start=${refCode}`;

      let linkedNow = false;

      if (validReferrer && user && validReferrer.id !== user.id) {
        const { data: existingRef } = await db
          .from('referrals')
          .select('id')
          .eq('referred_id', user.id)
          .maybeSingle();

        const canLink =
          isNew || (!user.referred_by && !existingRef && Number(user.sessions_done || 0) === 0);

        if (canLink) {
          if (!user.referred_by) {
            await db
              .from('users')
              .update({ referred_by: validReferrer.id })
              .eq('id', user.id);
          }

          if (!existingRef) {
            const { error: refErr } = await db
              .from('referrals')
              .insert({
                referrer_id: validReferrer.id,
                referred_id: user.id,
                verified: false,
              });
            if (refErr) console.error('referrals insert error:', refErr.message);
          }

          linkedNow = true;
        }
      }

      if (linkedNow && validReferrer?.telegram_id) {
        const inviteeName = escapeHtml(
          [msg.from.first_name, msg.from.last_name].filter(Boolean).join(' ') ||
            (msg.from.username ? `@${msg.from.username}` : 'New User')
        );

        await sendMessage(
          validReferrer.telegram_id,
          `⏳ <b>Your Referral is Pending!</b>\n\n👤 <b>Invited User:</b> ${inviteeName}\n\nOnce verified (as soon as they claim their first 3-hour mining session), this referral will be confirmed and you will receive <b>+500 HNR Points + 10% Lifetime Commission</b>! 🚀`
        );
      }

      const referrerLine = linkedNow
        ? `\n🤝 <b>Invited by:</b> ${escapeHtml(validReferrer.first_name || validReferrer.username || 'Friend')}\n`
        : '';

      const welcomeText = `🚀 <b>Welcome to HanuraCoin (HNR) Cloud Miner!</b> ⛏️
${referrerLine}
Start cloud mining BEP20-based <b>$HNR Points</b> right from Telegram — 100% free! Just tap once every 3 hours to keep earning.

🗓️ <b>UPCOMING LAUNCH:</b>
Official <b>$HNR Token Launch &amp; Listing</b> is targeted for <b>Q1 2027</b>! Start mining early to maximize your airdrop allocation.

👥 <b>INVITE FRIENDS &amp; FAMILY (REFER &amp; EARN):</b>
Share your referral link with friends and family to unlock massive rewards:
🔥 <b>+500 HNR Points</b> for every verified referral
💸 <b>10% Lifetime Commission</b> from their mining earnings

🎁 <b>Ready to mine?</b> Tap the button below to launch your miner now 👇`;

      await sendMessage(msg.chat.id, welcomeText, kb(refLink));
    } else if (cmd === '/balance') {
      const { user } = await getUser(db, msg.from, null);
      await sendMessage(
        msg.chat.id,
        `💰 <b>Your HanuraCoin Balance</b>\n\n🪙 HNR Points: <b>${Number(user?.points || 0).toFixed(2)}</b>\n💵 USDT Balance: <b>$${Number(user?.usdt || 0).toFixed(2)}</b>`,
        kb()
      );
    } else if (cmd === '/refer') {
      const { user } = await getUser(db, msg.from, null);
      const refCode = user?.ref_code || msg.from.id;
      const refLink = `https://t.me/${BOT_USERNAME}?start=${refCode}`;
      await sendMessage(
        msg.chat.id,
        `👥 <b>Invite Friends &amp; Family!</b>\n\nEarn <b>+500 HNR Points</b> + <b>10% Lifetime Commission</b> for every verified friend who joins.\n\n🔗 <b>Your Referral Link:</b>\n<code>${refLink}</code>`,
        kb(refLink)
      );
    }
  } catch (err) {
    console.error('Webhook error:', err);
  }

  return res.status(200).json({ ok: true });
}

export default async function handler(req, res) {
  try {
    if (req.method === 'POST' && req.body?.message?.reply_to_message) {
      const handled = await handleTelegramSupportReply(req.body);
      if (handled) return res.status(200).json({ ok: true });
    }
  } catch (e) {}
  return originalBotHandler(req, res);
}
