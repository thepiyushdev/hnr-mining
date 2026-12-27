import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

const {
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  BOT_TOKEN,
  WEBAPP_URL = 'https://hnr-mining.vercel.app',
} = process.env;

// 40% user share in real INR (1 USD ≈ ₹85, 20 Cash HNR = ₹1 → 0.40 * 85 * 20 = 680 HNR/USD)
const SUPER_COINS_PER_USD = 680;

function calcSuperReward(usd) {
  const n = Number(usd || 0);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.max(1, Math.round(n * SUPER_COINS_PER_USD));
}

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

async function notifyUser(chatId, text) {
  if (!BOT_TOKEN || !chatId) return;
  await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: [[{ text: '💸 Open Cash Mode', web_app: { url: WEBAPP_URL } }]] },
    }),
  }).catch(() => {});
}

export default async function handler(req, res) {

  if (req.query?.ogads === '1') {
    try {
      const q = { ...(req.query || {}), ...(typeof req.body === 'object' && req.body ? req.body : {}) };
      const expectedSecret = String(process.env.OGADS_POSTBACK_SECRET || '').trim();
      if (expectedSecret && String(q.secret || '').trim() !== expectedSecret) {
        return res.status(403).send('Invalid secret');
      }

      if (String(q.test || '') === '1') {
        return res.status(200).send('OK (OGAds postback endpoint live)');
      }

      const tid = Number(q.tid || q.aff_sub4 || q.aff_sub || q.subid || q.user_id || 0);
      const offerId = String(q.offer_id || q.offerid || q.id || '').trim().slice(0, 80);
      const offerName = String(q.offer_name || q.name || 'Super Offer').trim().slice(0, 160);
      const payoutUsd = Number(q.payout || q.amount || 0);
      const ts = String(q.ts || q.session_timestamp || '').trim();
      const ran = String(q.ran || q.tx_id || '').trim();
      const sessionIp = String(q.ip || q.session_ip || '').trim().slice(0, 64);

      if (!Number.isFinite(tid) || tid <= 0) {
        return res.status(400).send('Missing tid/aff_sub4');
      }

      const reward = calcSuperReward(payoutUsd);
      if (reward <= 0) {
        return res.status(200).send('Zero payout ignored');
      }

      const txKey = `ogads:${tid}:${offerId || 'na'}:${ts || ran || Date.now()}`;
      const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

      // Log into ogads_postbacks (dedup if table exists; never block credit if table schema differs)
      const { error: insErr } = await db.from('ogads_postbacks').insert({
        tx_key: txKey,
        telegram_id: tid,
        offer_id: offerId || null,
        offer_name: offerName,
        payout_usd: payoutUsd,
        reward_coins: reward,
        session_ip: sessionIp || null,
        credited: true,
      });

      if (insErr && insErr.code === '23505') {
        return res.status(200).send('Duplicate ignored');
      }

      // Credit Cash Mode wallet via RPC (updates offer_points + logs offer_credits atomically)
      const { data: rpcData, error: rpcErr } = await db.rpc('credit_offer_points', {
        p_tg_id: tid,
        p_hnr: reward,
        p_source: 'ogads',
        p_tx_id: txKey,
        p_usd: Number.isFinite(payoutUsd) ? payoutUsd : 0,
      });

      if (rpcData?.duplicate) {
        return res.status(200).send('Duplicate ignored');
      }

      if (rpcErr || !rpcData?.ok) {
        const { data: uRow } = await db
          .from('users')
          .select('id, offer_points')
          .eq('telegram_id', tid)
          .maybeSingle();

        if (uRow) {
          await db
            .from('users')
            .update({ offer_points: Number(uRow.offer_points || 0) + reward })
            .eq('id', uRow.id);

          await db.from('offer_credits').insert({
            telegram_id: tid,
            hnr_amount: reward,
            source: 'ogads',
            tx_id: txKey,
            usd_amount: Number.isFinite(payoutUsd) ? payoutUsd : 0,
          }).catch(() => {});
        }
      }

      const safeName = offerName.replace(/[<>&]/g, '');
      await notifyUser(
        tid,
        `🎉 <b>Super Offer Verified!</b>\n\n✅ <b>${safeName}</b>\n💰 <b>+${reward} Cash Coins</b> credited to your Cash Mode wallet!`
      );

      return res.status(200).send('OK');
    } catch (err) {
      return res.status(500).send(err.message || 'Server error');
    }
  }

  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const { action, pw, initData } = body;
    const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    if (String(action || '').startsWith('admin_')) {
      if (!pw) return res.status(401).json({ ok: false, error: 'Missing admin password' });
      const { data: valid } = await db.rpc('verify_admin_password', { pw });
      if (!valid) return res.status(401).json({ ok: false, error: 'Unauthorized' });

      if (action === 'admin_creator_list') {
      const { data: rows, error } = await db
        .from('creator_submissions')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) return res.status(500).json({ ok: false, error: error.message });
      return res.status(200).json({ ok: true, submissions: rows || [] });
    }

    if (action === 'admin_creator_decide') {
      const _b = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const subId = Number(_b.id);
      const decision = String(_b.decision || '').trim();
      const adminNote = String(_b.admin_note || '').trim().slice(0, 300);
      if (!subId || !['approve', 'reject', 'revoke'].includes(decision)) {
        return res.status(400).json({ ok: false, error: 'Invalid decision' });
      }

      const expectedStatus = decision === 'revoke' ? 'approved' : 'pending';
      const nextStatus = decision === 'approve' ? 'approved' : decision === 'reject' ? 'rejected' : 'revoked';

      const { data: sub, error: updErr } = await db
        .from('creator_submissions')
        .update({
          status: nextStatus,
          admin_note: adminNote || (decision === 'revoke' ? 'Post removed before 90 days' : null),
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', subId)
        .eq('status', expectedStatus)
        .select('*')
        .maybeSingle();

      if (updErr) return res.status(500).json({ ok: false, error: updErr.message });
      if (!sub) return res.status(409).json({ ok: false, error: 'Submission already processed' });

      const reward = Number(sub.reward_hnr || 0);
      if (decision === 'approve' || decision === 'revoke') {
        const { data: uRow } = await db
          .from('users')
          .select('id, points')
          .eq('telegram_id', sub.telegram_id)
          .maybeSingle();
        if (uRow) {
          const curPts = Number(uRow.points || 0);
          const nextPts = decision === 'approve' ? curPts + reward : Math.max(0, curPts - reward);
          await db.from('users').update({ points: nextPts }).eq('id', uRow.id);
        }
      }

      const taskName =
        sub.task_type === 'founder_article'
          ? 'HNRCOIN Post / Article Task'
          : sub.task_type === 'hnr_video'
          ? 'HanuraCoin Video (1K+ Views)'
          : 'Founder Video (1K+ Views)';

      if (decision === 'approve') {
        await notifyUser(
          sub.telegram_id,
          `✅ <b>Creator Task Approved!</b>\n\n🎉 +${reward.toLocaleString()} HNR has been added to your Mining balance for <b>${taskName}</b>.\n\n⚠️ Remember to keep your post live for at least 90 days.`
        );
      } else if (decision === 'reject') {
        await notifyUser(
          sub.telegram_id,
          `❌ <b>Creator Task Rejected</b>\n\nTask: <b>${taskName}</b>\nReason: ${adminNote || 'Did not meet requirements (real views, ownership proof, or original content).'}\n\nYou can fix it and submit again!`
        );
      } else {
        await notifyUser(
          sub.telegram_id,
          `⚠️ <b>Creator Reward Revoked</b>\n\n-${reward.toLocaleString()} HNR was deducted for <b>${taskName}</b>.\nReason: ${adminNote || 'Submitted post was removed before 90 days.'}`
        );
      }

      return res.status(200).json({
        ok: true,
        submission: sub,
        message: decision === 'approve' ? `Credited +${reward} HNR` : decision === 'revoke' ? `Revoked -${reward} HNR` : 'Rejected',
      });
    }

    if (action === 'admin_list') {
        const [
          { data: withdrawals },
          { data: cfg },
          { data: credits },
          { data: mega },
          { data: superOffers },
          { data: superSubs },
        ] = await Promise.all([
          db.from('offer_withdrawals').select('*').order('id', { ascending: false }).limit(200),
          db.from('offer_hub_config').select('*').eq('id', 1).maybeSingle(),
          db.from('offer_credits').select('*').order('id', { ascending: false }).limit(50),
          db.from('mega_submissions').select('*').order('id', { ascending: false }).limit(100),
          db.from('super_offers').select('*').order('id', { ascending: false }).limit(100),
          db.from('super_submissions').select('*').order('id', { ascending: false }).limit(150),
        ]);
        return res.status(200).json({
          ok: true,
          withdrawals: withdrawals || [],
          config: cfg || { survey_url: '', min_hnr: 2000, rate_hnr_per_usd: 2000 },
          credits: credits || [],
          mega_submissions: mega || [],
          super_offers: superOffers || [],
          super_submissions: superSubs || [],
        });
      }

      if (action === 'admin_cash_map') {
        const ids = Array.isArray(body.ids) ? body.ids.filter(Boolean) : [];
        if (ids.length === 0) return res.status(200).json({ ok: true, map: {} });
        const { data: rows, error } = await db
          .from('users')
          .select('id, offer_points')
          .in('id', ids);
        if (error) return res.status(500).json({ ok: false, error: error.message });
        const map = {};
        for (const r of rows || []) map[r.id] = Number(r.offer_points || 0);
        return res.status(200).json({ ok: true, map });
      }

      if (action === 'admin_super_save') {
        const title = String(body.title || '').trim();
        const tracking_url = String(body.tracking_url || '').trim();
        const steps = String(body.steps || '').trim() || '1. Click Start Offer & install the app\n2. Open & complete signup/task\n3. Upload screenshot proof below';
        const payout_usd = Number(body.payout_usd || 0);
        if (!title || !tracking_url.startsWith('http') || !Number.isFinite(payout_usd) || payout_usd <= 0) {
          return res.status(400).json({ ok: false, error: 'Enter valid title, https link, and USD payout' });
        }
        const reward_hnr = calcSuperReward(payout_usd);
        const { data: row, error } = await db
          .from('super_offers')
          .insert({ title, steps, tracking_url, payout_usd, reward_hnr, active: true })
          .select('*')
          .single();
        if (error) return res.status(500).json({ ok: false, error: error.message });
        return res.status(200).json({ ok: true, offer: row });
      }

      if (action === 'admin_super_toggle') {
        const id = Number(body.id || 0);
        const active = !!body.active;
        const { error } = await db.from('super_offers').update({ active }).eq('id', id);
        if (error) return res.status(500).json({ ok: false, error: error.message });
        return res.status(200).json({ ok: true, active });
      }

      if (action === 'admin_super_delete') {
        const id = Number(body.id || 0);
        const { error } = await db.from('super_offers').delete().eq('id', id);
        if (error) return res.status(500).json({ ok: false, error: error.message });
        return res.status(200).json({ ok: true });
      }

      if (action === 'admin_super_decide') {
        const { sid, approve, note, reward_hnr } = body;
        const { data: sub, error: selErr } = await db
          .from('super_submissions')
          .select('*')
          .eq('id', Number(sid))
          .maybeSingle();
        if (selErr || !sub) return res.status(404).json({ ok: false, error: 'Submission not found' });
        if (sub.status === 'rejected') return res.status(400).json({ ok: false, error: 'Already rejected' });
        if (sub.status === 'approved' && approve) return res.status(400).json({ ok: false, error: 'Already approved' });

        const wasApproved = sub.status === 'approved';
        const nextStatus = approve ? 'approved' : 'rejected';
        const reward = Number(sub.reward_hnr || 0);

        const { error: updErr } = await db
          .from('super_submissions')
          .update({ status: nextStatus, note: note || null, ...(approve ? { reward_hnr: reward } : {}) })
          .eq('id', sub.id);
        if (updErr) return res.status(500).json({ ok: false, error: updErr.message });

        if (approve) {
          const { error: rpcErr } = await db.rpc('credit_offer_points', {
            p_tg_id: Number(sub.telegram_id),
            p_hnr: reward,
            p_source: 'super_offer',
            p_tx_id: `super_${sub.id}`,
            p_usd: Number(sub.payout_usd || 0),
          });
          if (rpcErr) {
            const { data: uRow } = await db.from('users').select('id, offer_points').eq('telegram_id', sub.telegram_id).maybeSingle();
            if (uRow) {
              await db.from('users').update({ offer_points: Number(uRow.offer_points || 0) + reward }).eq('id', uRow.id);
            }
          }
          await notifyUser(
            sub.telegram_id,
            `🏆 <b>Super Offer Verified!</b>\n\nOffer: <b>${sub.offer_title}</b>\nReward: <b>+${reward} Cash HNR (₹${(reward / 20).toFixed(2)})</b> added to your Cash Mode balance!`
          );
          return res.status(200).json({ ok: true, status: nextStatus, reward, revoked: false });
        }

        if (wasApproved) {
          const { data: uRow } = await db
            .from('users')
            .select('id, offer_points')
            .eq('telegram_id', sub.telegram_id)
            .maybeSingle();
          let nextBal = 0;
          if (uRow) {
            nextBal = Math.max(0, Number(uRow.offer_points || 0) - reward);
            const { error: dedErr } = await db
              .from('users')
              .update({ offer_points: nextBal })
              .eq('id', uRow.id);
            if (dedErr) return res.status(500).json({ ok: false, error: dedErr.message });
          }
          await db.from('offer_credits').delete().eq('tx_id', `super_${sub.id}`);
          await notifyUser(
            sub.telegram_id,
            `❌ <b>Super Offer Approval Revoked</b>\n\nOffer: <b>${sub.offer_title}</b>\n<b>-${reward} Cash HNR</b> has been deducted from your Cash Mode balance.${note ? `\nReason: ${note}` : ''}`
          );
          return res.status(200).json({ ok: true, status: nextStatus, revoked: true, deducted: reward, offer_points: nextBal });
        }

        await notifyUser(
          sub.telegram_id,
          `❌ <b>Super Offer Proof Rejected</b>\n\nOffer: <b>${sub.offer_title}</b>\nLead was not verified by our partner.${note ? `\nReason: ${note}` : ''}`
        );
        return res.status(200).json({ ok: true, status: nextStatus, revoked: false });
      }

      if (action === 'admin_decide') {
        const { wid, approve, tx_hash, note } = body;
        const { data, error } = await db.rpc('decide_offer_withdrawal', {
          p_wid: Number(wid),
          p_approve: !!approve,
          p_tx: tx_hash || null,
          p_note: note || null,
        });
        if (error || !data?.ok) {
          return res.status(400).json({ ok: false, error: error?.message || data?.error || 'Action failed' });
        }
        const w = data.withdrawal;
        if (w?.telegram_id) {
          const isInr = String(w.wallet || '').startsWith('[UPI]') || String(w.wallet || '').startsWith('[REDEEM]');
          const inrAmt = Math.round((Number(w.hnr_amount || 0) / 2000) * 100);
          const amtText = isInr
            ? `<b>₹${inrAmt} INR</b>`
            : `<b>$${Number(w.usdt_amount).toFixed(2)} USDT (BEP-20)</b>`;
          const msg = approve
            ? `✅ <b>Payout Sent!</b>\n\nAmount: ${amtText}\nSwapped: ${Number(w.hnr_amount).toLocaleString()} Cash HNR\nTo: <code>${w.wallet}</code>${w.tx_hash ? `\nRef/Code: <code>${w.tx_hash}</code>` : ''}`
            : `❌ <b>Withdrawal Rejected & Refunded</b>\n\n<b>+${Number(w.hnr_amount).toLocaleString()} Cash HNR</b> has been refunded to your Cash Mode balance.${w.note ? `\nReason: ${w.note}` : ''}`;
          await notifyUser(w.telegram_id, msg);
        }
        return res.status(200).json({ ok: true, withdrawal: w });
      }

      if (action === 'admin_mega_decide') {
        const { sid, approve, note } = body;
        const { data: sub, error: selErr } = await db
          .from('mega_submissions')
          .select('*')
          .eq('id', Number(sid))
          .maybeSingle();
        if (selErr || !sub) return res.status(404).json({ ok: false, error: 'Submission not found' });
        if (sub.status === 'rejected') return res.status(400).json({ ok: false, error: 'Already rejected' });
        if (sub.status === 'approved' && approve) return res.status(400).json({ ok: false, error: 'Already approved' });

        const wasApproved = sub.status === 'approved';
        const nextStatus = approve ? 'approved' : 'rejected';
        const customR = Number(body.reward_hnr);
        const reward = approve && body.reward_hnr !== undefined && body.reward_hnr !== '' && Number.isFinite(customR) && customR >= 0 ? Math.round(customR) : Number(sub.reward_hnr || 60);

        const { error: updErr } = await db
          .from('mega_submissions')
          .update({ status: nextStatus, note: note || null })
          .eq('id', sub.id);
        if (updErr) return res.status(500).json({ ok: false, error: updErr.message });

        if (approve) {
          const { error: rpcErr } = await db.rpc('credit_offer_points', {
            p_tg_id: Number(sub.telegram_id),
            p_hnr: reward,
            p_source: 'mega_offer',
            p_tx_id: `mega_${sub.id}`,
            p_usd: Number((reward / 2000).toFixed(4)),
          });
          if (rpcErr) {
            const { data: uRow } = await db.from('users').select('id, offer_points').eq('telegram_id', sub.telegram_id).maybeSingle();
            if (uRow) {
              await db.from('users').update({ offer_points: Number(uRow.offer_points || 0) + reward }).eq('id', uRow.id);
            }
          }
          await notifyUser(
            sub.telegram_id,
            `🎉 <b>Mega Offer Approved!</b>\n\n<b>+${reward} Cash HNR (${(reward / 2000).toFixed(2)})</b> has been added to your withdrawable Cash Mode balance!${note ? `\n\n📝 <b>Note:</b> ${note}` : ''}`
          );
          return res.status(200).json({ ok: true, status: nextStatus, reward, revoked: false });
        }

        if (wasApproved) {
          const { data: uRow } = await db
            .from('users')
            .select('id, offer_points')
            .eq('telegram_id', sub.telegram_id)
            .maybeSingle();
          let nextBal = 0;
          if (uRow) {
            nextBal = Math.max(0, Number(uRow.offer_points || 0) - reward);
            const { error: dedErr } = await db
              .from('users')
              .update({ offer_points: nextBal })
              .eq('id', uRow.id);
            if (dedErr) return res.status(500).json({ ok: false, error: dedErr.message });
          }
          await db.from('offer_credits').delete().eq('tx_id', `mega_${sub.id}`);
          await notifyUser(
            sub.telegram_id,
            `❌ <b>Mega Offer Approval Revoked</b>\n\n<b>-${reward} Cash HNR</b> has been deducted from your Cash Mode balance.${note ? `\nReason: ${note}` : ''}`
          );
          return res.status(200).json({ ok: true, status: nextStatus, revoked: true, deducted: reward, offer_points: nextBal });
        }

        await notifyUser(
          sub.telegram_id,
          `❌ <b>Mega Offer Proofs Rejected</b>\n\nYour 3 task join screenshots could not be verified.${note ? `\nReason: ${note}` : ''}`
        );
        return res.status(200).json({ ok: true, status: nextStatus, revoked: false });
      }

      if (action === 'admin_set_survey') {
        const survey_url = String(body.survey_url || '').trim();
        await db.from('offer_hub_config').upsert({ id: 1, survey_url, min_hnr: 2000, rate_hnr_per_usd: 2000 });
        return res.status(200).json({ ok: true, survey_url });
      }

      if (action === 'admin_adjust') {
        const tgId = Number(body.telegram_id || 0);
        const userId = body.user_id || null;
        const amount = Math.round(Number(body.amount || 0));
        if ((!tgId && !userId) || !Number.isFinite(amount) || amount === 0) {
          return res.status(400).json({ ok: false, error: 'Enter Telegram ID and valid amount' });
        }

        if (amount > 0 && tgId) {
          const { data, error } = await db.rpc('credit_offer_points', {
            p_tg_id: tgId,
            p_hnr: amount,
            p_source: 'admin_adjust',
            p_tx_id: null,
            p_usd: 0,
          });
          if (!error && data?.ok) {
            const { data: uRow } = await db.from('users').select('offer_points').eq('telegram_id', tgId).maybeSingle();
            return res.status(200).json({ ...data, ok: true, offer_points: Number(uRow?.offer_points || 0) });
          }
        }

        const selQ = userId
          ? db.from('users').select('id, telegram_id, offer_points').eq('id', userId).maybeSingle()
          : db.from('users').select('id, telegram_id, offer_points').eq('telegram_id', tgId).maybeSingle();
        const { data: uRow, error: selErr } = await selQ;
        if (selErr || !uRow) return res.status(404).json({ ok: false, error: 'User not found' });

        const nextBal = Math.max(0, Number(uRow.offer_points || 0) + amount);
        const { error: updErr } = await db.from('users').update({ offer_points: nextBal }).eq('id', uRow.id);
        if (updErr) return res.status(500).json({ ok: false, error: updErr.message });

        return res.status(200).json({ ok: true, offer_points: nextBal });
      }

      return res.status(400).json({ ok: false, error: 'Unknown admin action' });
    }

    const tgUser = verifyInitData(initData);
    if (!tgUser?.id) return res.status(401).json({ ok: false, error: 'Open inside Telegram to access Cash Mode' });
    const tgId = Number(tgUser.id);

    if (action === 'get_state') {
      const [
        { data: u },
        { data: withdrawals },
        { data: credits },
        { data: cfg },
        { data: mega },
        { data: superOffers },
        { data: superSubs },
      ] = await Promise.all([
        db.from('users').select('offer_points, points, usdt').eq('telegram_id', tgId).maybeSingle(),
        db.from('offer_withdrawals').select('*').eq('telegram_id', tgId).order('id', { ascending: false }).limit(30),
        db.from('offer_credits').select('*').eq('telegram_id', tgId).order('id', { ascending: false }).limit(20),
        db.from('offer_hub_config').select('*').eq('id', 1).maybeSingle(),
        db.from('mega_submissions').select('id, gems_used, reward_hnr, status, note, created_at').eq('telegram_id', tgId).order('id', { ascending: false }).limit(15),
        db.from('super_offers').select('id, title, steps, tracking_url, reward_hnr, created_at').eq('active', true).order('id', { ascending: false }).limit(50),
        db.from('super_submissions').select('id, offer_id, offer_title, reward_hnr, status, note, created_at').eq('telegram_id', tgId).order('id', { ascending: false }).limit(50),
      ]);
      return res.status(200).json({
        ok: true,
        tg_id: tgId,
        offer_points: Number(u?.offer_points || 0),
        mining_points: Number(u?.points || 0),
        withdrawals: withdrawals || [],
        credits: credits || [],
        mega_submissions: mega || [],
        super_offers: superOffers || [],
        super_submissions: superSubs || [],
        survey_url: cfg?.survey_url || '',
        min_hnr: 1000,
        rate: 2000,
      });
    }

    if (action === 'get_campaign') {
      // Read-only: 7-day Mega Offer leaderboard + this user's count/rank (see 20261215_mega_campaign.sql)
      const { data, error } = await db.rpc('campaign_leaderboard', {
        p_campaign: 'mega_500',
        p_tg_id: tgId,
        p_limit: 10,
      });
      if (error) return res.status(500).json({ ok: false, error: error.message });
      if (!data?.ok) return res.status(404).json({ ok: false, error: 'No active campaign right now' });
      return res.status(200).json(data);
    }

    if (action === 'creator_list') {
      const { data: rows, error } = await db
        .from('creator_submissions')
        .select('id, task_type, platform, post_url, note, reward_hnr, status, admin_note, created_at, reviewed_at')
        .eq('telegram_id', tgId)
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) return res.status(500).json({ ok: false, error: error.message });
      return res.status(200).json({ ok: true, submissions: rows || [] });
    }

    if (action === 'creator_submit') {
      const _b = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const REWARDS = { founder_article: 1000, hnr_video: 10000, founder_video: 10000 };
      const taskType = String(_b.task_type || '').trim();
      const platform = String(_b.platform || 'Other').trim().slice(0, 40);
      const rawUrl = String(_b.post_url || '').trim().slice(0, 500);
      const note = String(_b.note || '').trim().slice(0, 240);

      if (!REWARDS[taskType]) return res.status(400).json({ ok: false, error: 'Invalid creator task' });
      let parsedUrl;
      try {
        parsedUrl = new URL(rawUrl);
        if (!['http:', 'https:'].includes(parsedUrl.protocol)) throw new Error('bad protocol');
      } catch {
        return res.status(400).json({ ok: false, error: 'Please enter a valid https:// link' });
      }
      const normUrl = (parsedUrl.host.toLowerCase() + parsedUrl.pathname.replace(/\/+$/, '') + parsedUrl.search).slice(0, 500);

      const { count: pendingCount } = await db
        .from('creator_submissions')
        .select('id', { count: 'exact', head: true })
        .eq('telegram_id', tgId)
        .eq('status', 'pending');
      if ((pendingCount || 0) >= 5) {
        return res.status(429).json({ ok: false, error: 'You already have 5 pending links under review. Wait for approval first.' });
      }

      const { data: dup } = await db
        .from('creator_submissions')
        .select('id, status')
        .eq('normalized_url', normUrl)
        .in('status', ['pending', 'approved'])
        .maybeSingle();
      if (dup) {
        return res.status(409).json({ ok: false, error: 'This link has already been submitted.' });
      }

      const { data: uRow } = await db
        .from('users')
        .select('username, first_name')
        .eq('telegram_id', tgId)
        .maybeSingle();

      const { data: inserted, error: insErr } = await db
        .from('creator_submissions')
        .insert({
          telegram_id: tgId,
          username: uRow?.username || null,
          first_name: uRow?.first_name || null,
          task_type: taskType,
          platform,
          post_url: rawUrl,
          normalized_url: normUrl,
          note: note || null,
          reward_hnr: REWARDS[taskType],
          status: 'pending',
        })
        .select('*')
        .single();

      if (insErr) return res.status(500).json({ ok: false, error: insErr.message });
      return res.status(200).json({ ok: true, submission: inserted });
    }

    if (action === 'profile_tasks_status' || action === 'claim_profile_task') {
      const { handleProfileTask } = await import('./_profileTasks.js');
      return await handleProfileTask({ action, body, tgId, db, res });
    }

    if (action === 'bday_event_status') {
      const { handleBdayEvent } = await import('./_bdayEvent.js');
      return await handleBdayEvent({ tgId, db, res });
    }

    if (
      action === 'home_tasks_status' ||
      action === 'home_task_start' ||
      action === 'home_task_abort' ||
      action === 'home_task_complete'
    ) {
      const { handleHomeCashTasks } = await import('./_homeCashTasks.js');
      return await handleHomeCashTasks({ action, body, tgId, db, res });
    }

    if (action === 'ref10k_event_status') {
      const { handleRef10kEvent } = await import('./_ref10kEvent.js');
      return await handleRef10kEvent({ tgId, db, res });
    }

    if (action === 'ogads_offers') {
      const apiKey = String(process.env.OGADS_API_KEY || '').trim().replace(/^["']|["']$/g, '').replace(/^Bearer\s+/i, '').trim();
      if (!apiKey) {
        return res.status(500).json({ ok: false, error: 'OGADS_API_KEY not configured on server' });
      }

      const rawIp = req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || req.socket?.remoteAddress || '';
      const clientIp = String(rawIp).split(',')[0].trim().replace(/^::ffff:/, '');
      const ua = String(
        body.ua ||
        req.headers['user-agent'] ||
        'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36'
      ).slice(0, 400);
      const lang = String(req.headers['accept-language'] || 'en').split(',')[0].split('-')[0].replace(/[^a-z]/gi, '') || 'en';

      const params = new URLSearchParams({
        ip: clientIp || '1.1.1.1',
        user_agent: ua,
        lang,
        site: WEBAPP_URL,
        max: '25',
        aff_sub: String(tgId),
        aff_sub4: String(tgId),
        aff_sub5: 'hnr_super',
      });

      const ogRes = await fetch(`https://apptrck.org/api/v2?${params.toString()}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: 'application/json',
        },
      });

      const ogText = await ogRes.text().catch(() => '');
      let ogJson = null;
      try { ogJson = JSON.parse(ogText); } catch {}
      if (!ogRes.ok || !ogJson || ogJson.success === false) {
        const msg = ogJson?.error || ogJson?.message || ogText.slice(0, 120) || `OGAds API error (${ogRes.status})`;
        return res.status(502).json({
          ok: false,
          error: `OGAds (${ogRes.status}): ${msg} [len:${apiKey.length}, pipe:${apiKey.includes('|')}]`,
        });
      }

      const rawOffers = Array.isArray(ogJson.offers) ? ogJson.offers : [];
      const offers = rawOffers
        .map((o) => {
          const payoutUsd = Number(o.payout || 0);
          return {
            id: String(o.offerid ?? o.id ?? o.offer_id ?? ''),
            title: String(o.name_short || o.name || 'Super Task'),
            description: String(o.advisory || o.description || 'Install & complete the required steps to earn coins.'),
            picture: String(o.picture || o.icon || ''),
            payout_usd: payoutUsd,
            reward: calcSuperReward(payoutUsd),
            link: String(o.link || o.url || ''),
            device: String(o.device || ''),
            country: String(o.country || ''),
          };
        })
        .filter((o) => o.id && o.link && o.reward > 0);

      const { data: compRows } = await db
        .from('ogads_postbacks')
        .select('id, offer_id, offer_name, reward_coins, created_at')
        .eq('telegram_id', tgId)
        .order('created_at', { ascending: false })
        .limit(20);

      return res.status(200).json({ ok: true, offers, completed: compRows || [] });
    }

    if (action === 'submit_super') {
      const offerId = Number(body.offer_id || 0);
      const screenshot = String(body.screenshot || '');
      if (!offerId || !screenshot.startsWith('data:image/') || screenshot.length > 480000) {
        return res.status(400).json({ ok: false, error: 'Please upload a valid screenshot proof' });
      }
      const { data: offer, error: offErr } = await db
        .from('super_offers')
        .select('*')
        .eq('id', offerId)
        .eq('active', true)
        .maybeSingle();
      if (offErr || !offer) return res.status(404).json({ ok: false, error: 'Offer is no longer active' });

      const { data: existing } = await db
        .from('super_submissions')
        .select('id, status')
        .eq('telegram_id', tgId)
        .eq('offer_id', offerId)
        .in('status', ['pending', 'approved'])
        .limit(1);
      if (existing && existing.length > 0) {
        return res.status(400).json({ ok: false, error: 'You already submitted this Super Offer' });
      }

      const { data: row, error } = await db
        .from('super_submissions')
        .insert({
          offer_id: offer.id,
          offer_title: offer.title,
          telegram_id: tgId,
          username: tgUser.username || null,
          first_name: tgUser.first_name || null,
          payout_usd: Number(offer.payout_usd || 0),
          reward_hnr: Number(offer.reward_hnr || 0),
          screenshot_data: screenshot,
          status: 'pending',
        })
        .select('id, offer_id, offer_title, reward_hnr, status, created_at')
        .single();
      if (error) return res.status(500).json({ ok: false, error: error.message });
      return res.status(200).json({ ok: true, submission: row });
    }

    if (action === 'submit_mega') {
      const list = Array.isArray(body.screenshots) ? body.screenshots.map((s) => String(s || '')) : [];
      const gemsUsed = Math.max(9, Math.min(20, Number(body.gems_used || 10)));
      if (list.length !== 3) {
        return res.status(400).json({ ok: false, error: 'Please upload all 3 task join screenshots' });
      }
      let totalLen = 0;
      for (const s of list) {
        if (!s.startsWith('data:image/') || s.length > 450000) {
          return res.status(400).json({ ok: false, error: 'One of the screenshots is invalid or too large' });
        }
        totalLen += s.length;
      }
      if (totalLen > 1400000) {
        return res.status(400).json({ ok: false, error: 'Total screenshot size is too large' });
      }

      const { data: row, error } = await db
        .from('mega_submissions')
        .insert({
          telegram_id: tgId,
          username: tgUser.username || null,
          first_name: tgUser.first_name || null,
          gems_used: gemsUsed,
          reward_hnr: 60,
          screenshot_data: JSON.stringify(list),
          status: 'pending',
        })
        .select('id, status, reward_hnr, created_at')
        .single();
      if (error) return res.status(500).json({ ok: false, error: error.message });
      return res.status(200).json({ ok: true, submission: row });
    }

    if (action === 'request_withdraw') {
      const method = String(body.method || 'bep20').toLowerCase();
      const hnr = Math.floor(Number(body.hnr || 0));
      const rawDest = String(body.wallet || '').trim();

      const minHnr = method === 'bep20' ? 2000 : 1000;
      if (!Number.isFinite(hnr) || hnr < minHnr) {
        return res.status(400).json({ ok: false, error: `Minimum ${minHnr} Cash HNR required` });
      }
      if (method === 'bep20' && !/^0x[a-fA-F0-9]{40}$/.test(rawDest)) {
        return res.status(400).json({ ok: false, error: 'Enter a valid 0x BEP-20 address' });
      }
      if (method === 'upi' && (!rawDest.includes('@') || rawDest.length < 5)) {
        return res.status(400).json({ ok: false, error: 'Enter a valid UPI ID (e.g. name@upi)' });
      }
      if (method === 'redeem' && rawDest.length < 4) {
        return res.status(400).json({ ok: false, error: 'Enter email or phone for Redeem Code delivery' });
      }

      const destFormatted =
        method === 'upi' ? `[UPI] ${rawDest}` :
        method === 'redeem' ? `[REDEEM] ${rawDest}` :
        rawDest;

      const { data: uRow, error: uErr } = await db
        .from('users')
        .select('id, offer_points, username, first_name')
        .eq('telegram_id', tgId)
        .maybeSingle();
      if (uErr || !uRow) return res.status(404).json({ ok: false, error: 'User not found' });

      const curBal = Number(uRow.offer_points || 0);
      if (curBal < hnr) return res.status(400).json({ ok: false, error: 'Insufficient Cash HNR balance' });

      const { error: dedErr } = await db
        .from('users')
        .update({ offer_points: curBal - hnr })
        .eq('id', uRow.id);
      if (dedErr) return res.status(500).json({ ok: false, error: dedErr.message });

      const usdtAmt = Number((hnr / 2000).toFixed(4));
      const { data: wRow, error: insErr } = await db
        .from('offer_withdrawals')
        .insert({
          telegram_id: tgId,
          username: uRow.username || tgUser.username || null,
          first_name: uRow.first_name || tgUser.first_name || null,
          hnr_amount: hnr,
          usdt_amount: usdtAmt,
          wallet: destFormatted,
          status: 'pending',
        })
        .select('*')
        .single();

      if (insErr) {
        await db.from('users').update({ offer_points: curBal }).eq('id', uRow.id);
        return res.status(500).json({ ok: false, error: insErr.message });
      }

      return res.status(200).json({ ok: true, withdrawal: wRow });
    }

    return res.status(400).json({ ok: false, error: 'Invalid action' });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
