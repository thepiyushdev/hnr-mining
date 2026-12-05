import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

const {
  BOT_TOKEN,
  SUPABASE_URL,
  VITE_SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_ANON_KEY,
  VITE_SUPABASE_ANON_KEY,
} = process.env;

const SB_URL = SUPABASE_URL || VITE_SUPABASE_URL;
const SB_ANON = SUPABASE_ANON_KEY || VITE_SUPABASE_ANON_KEY;

export const MILESTONES = [
  { id: 1, target: 1, title: 'First Recruit', hnr: 2500, cash: 0, badge: '+2,500 HNR' },
  { id: 2, target: 3, title: 'Squad Builder', hnr: 7500, cash: 100, badge: '+7,500 HNR · +100 Cash' },
  { id: 3, target: 5, title: 'Growth Partner', hnr: 15000, cash: 250, badge: '+15,000 HNR · +250 Cash' },
  { id: 4, target: 10, title: 'Hanura Ambassador', hnr: 40000, cash: 600, badge: '+40,000 HNR · +600 Cash' },
];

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

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const adminDb = createClient(SB_URL, SUPABASE_SERVICE_ROLE_KEY);

    const verifiedUser = verifyInitData(body.initData);
    let tgId = Number(verifiedUser?.id || 0);
    let profile = null;

    // Fetch authoritative profile using the user's Supabase JWT
    if (body.access_token && SB_ANON) {
      const userDb = createClient(SB_URL, SB_ANON, {
        global: { headers: { Authorization: `Bearer ${body.access_token}` } },
      });
      const { data: prof } = await userDb.rpc('get_profile');
      if (prof) profile = prof;
      if (!tgId && prof?.telegram_id) tgId = Number(prof.telegram_id);
      if (!tgId) {
        const { data: authU } = await userDb.auth.getUser();
        const metaTg = authU?.user?.user_metadata?.telegram_id;
        if (metaTg) tgId = Number(metaTg);
      }
    }

    if (!tgId) return res.status(401).json({ ok: false, error: 'Open inside Telegram' });

    const { data: uRow } = await adminDb.from('users').select('*').eq('telegram_id', tgId).maybeSingle();
    if (!uRow) return res.status(404).json({ ok: false, error: 'User not found' });

    const verifiedRefs = Number(profile?.verified_refs ?? uRow.verified_refs ?? 0);

    const { data: claims } = await adminDb
      .from('ref_milestone_claims')
      .select('milestone_id')
      .eq('telegram_id', tgId);
    const claimedIds = (claims || []).map((c) => Number(c.milestone_id));

    if (body.action === 'list') {
      return res.status(200).json({
        ok: true,
        milestones: MILESTONES,
        claimed_ids: claimedIds,
        verified_refs: verifiedRefs,
      });
    }

    if (body.action === 'claim') {
      const mId = Number(body.milestone_id || 0);
      const m = MILESTONES.find((x) => x.id === mId);
      if (!m) return res.status(400).json({ ok: false, error: 'Invalid milestone' });
      if (verifiedRefs < m.target) {
        return res.status(400).json({ ok: false, error: `Need ${m.target} verified friends first` });
      }
      if (claimedIds.includes(m.id)) {
        return res.status(400).json({ ok: false, error: 'Already claimed' });
      }

      // Lock claim atomically via unique constraint
      const { error: insErr } = await adminDb.from('ref_milestone_claims').insert({
        telegram_id: tgId,
        milestone_id: m.id,
        hnr_reward: m.hnr,
        cash_reward: m.cash,
      });
      if (insErr) {
        if (insErr.code === '23505') return res.status(400).json({ ok: false, error: 'Already claimed' });
        return res.status(500).json({ ok: false, error: insErr.message });
      }

      // Credit HNR balance safely
      if (m.hnr > 0) {
        const candidates = ['points', 'balance', 'hnr_balance', 'coins'];
        const profBal = profile?.points ?? profile?.balance ?? profile?.hnr_balance;
        let balCol = candidates.find((k) => typeof uRow[k] === 'number' && profBal !== undefined && Math.abs(uRow[k] - Number(profBal)) < 1);
        if (!balCol) balCol = candidates.find((k) => typeof uRow[k] === 'number');
        if (balCol) {
          const patch = { [balCol]: Number(uRow[balCol] || 0) + m.hnr };
          if (typeof uRow.total_earned === 'number') patch.total_earned = Number(uRow.total_earned) + m.hnr;
          await adminDb.from('users').update(patch).eq('telegram_id', tgId);
        }
      }

      // Credit Cash HNR to Instant USDT Vault
      if (m.cash > 0) {
        await adminDb.rpc('credit_offer_points', {
          p_tg_id: tgId,
          p_hnr: m.cash,
          p_source: 'offerwall',
          p_tx_id: `ref_ms_${tgId}_${m.id}`,
          p_usd: 0,
        });
      }

      return res.status(200).json({
        ok: true,
        milestone: m,
        claimed_ids: [...claimedIds, m.id],
      });
    }

    return res.status(400).json({ ok: false, error: 'Invalid action' });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
