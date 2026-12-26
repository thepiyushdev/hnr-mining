// 30-Day $10,000 in $HNR Referral Pool: 26 Dec 2026 21:00 IST -> 25 Jan 2027 21:00 IST
const START_ISO = '2026-12-26T15:30:00.000Z';
const END_ISO = '2027-01-25T15:30:00.000Z';
const POOL_USD = 10000;
const MIN_MINING_CLAIMS = 2;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getMiningCount(u) {
  return Number(
    u?.mining_claims ??
    u?.total_claims ??
    u?.claims_count ??
    u?.mining_count ??
    0
  );
}

export async function handleRef10kEvent({ tgId, db, res }) {
  try {
    const [{ data: me }, { data: refUsers }] = await Promise.all([
      db
        .from('users')
        .select('id, telegram_id, first_name, username, ref_code')
        .eq('telegram_id', tgId)
        .maybeSingle(),
      db
        .from('users')
        .select('*')
        .not('referred_by', 'is', null)
        .gte('created_at', START_ISO)
        .lte('created_at', END_ISO)
        .limit(5000),
    ]);

    const rawKeys = [
      ...new Set(
        (refUsers || [])
          .map((u) => String(u.referred_by || '').trim())
          .filter(Boolean)
      ),
    ];

    const keyToUser = new Map();
    if (rawKeys.length) {
      const numericKeys = rawKeys.filter((k) => /^\d+$/.test(k)).map(Number);
      const uuidKeys = rawKeys.filter((k) => UUID_RE.test(k));

      const lookups = [
        db
          .from('users')
          .select('id, telegram_id, first_name, username, ref_code')
          .in('ref_code', rawKeys),
      ];
      if (numericKeys.length) {
        lookups.push(
          db
            .from('users')
            .select('id, telegram_id, first_name, username, ref_code')
            .in('telegram_id', numericKeys)
        );
      }
      if (uuidKeys.length) {
        lookups.push(
          db
            .from('users')
            .select('id, telegram_id, first_name, username, ref_code')
            .in('id', uuidKeys)
        );
      }

      const results = await Promise.all(lookups);
      for (const r of results) {
        for (const u of r?.data || []) {
          if (u.id != null) keyToUser.set(String(u.id), u);
          if (u.telegram_id != null) keyToUser.set(String(u.telegram_id), u);
          if (u.ref_code) keyToUser.set(String(u.ref_code), u);
        }
      }
    }

    const statsByTg = new Map();
    let totalVerifiedGlobal = 0;

    for (const u of refUsers || []) {
      const rk = String(u.referred_by || '').trim();
      const refOwner = keyToUser.get(rk);
      if (!refOwner?.telegram_id) continue;
      // Ignore self-referral
      if (String(refOwner.telegram_id) === String(u.telegram_id)) continue;

      const ownerKey = String(refOwner.telegram_id);
      if (!statsByTg.has(ownerKey)) {
        statsByTg.set(ownerKey, {
          telegram_id: ownerKey,
          name:
            refOwner.first_name ||
            (refOwner.username ? '@' + refOwner.username : 'Miner #' + ownerKey.slice(-4)),
          verified: 0,
          pending: 0,
        });
      }

      const rec = statsByTg.get(ownerKey);
      if (getMiningCount(u) >= MIN_MINING_CLAIMS) {
        rec.verified += 1;
        totalVerifiedGlobal += 1;
      } else {
        rec.pending += 1;
      }
    }

    const sorted = [...statsByTg.values()]
      .filter((x) => x.verified > 0)
      .sort((a, b) => b.verified - a.verified || b.pending - a.pending);

    const myKey = String(tgId);
    const myRec = statsByTg.get(myKey) || { verified: 0, pending: 0 };
    const myRankIdx = sorted.findIndex((x) => x.telegram_id === myKey);
    const myRank = myRankIdx >= 0 ? myRankIdx + 1 : null;

    const myShareUsd =
      totalVerifiedGlobal > 0 && myRec.verified > 0
        ? Number(((myRec.verified / totalVerifiedGlobal) * POOL_USD).toFixed(2))
        : 0;

    const perRefUsd =
      totalVerifiedGlobal > 0
        ? Number((POOL_USD / totalVerifiedGlobal).toFixed(2))
        : 0;

    const leaderboard = sorted.slice(0, 15).map((r, i) => ({
      rank: i + 1,
      telegram_id: r.telegram_id,
      name: r.name,
      verified: r.verified,
      share_usd: Number(((r.verified / totalVerifiedGlobal) * POOL_USD).toFixed(2)),
      is_me: r.telegram_id === myKey,
    }));

    const refCode = String(me?.ref_code || tgId).trim();
    const refLink = `https://t.me/HNRCOIN_bot?start=${refCode}`;

    return res.status(200).json({
      ok: true,
      start_iso: START_ISO,
      end_iso: END_ISO,
      pool_usd: POOL_USD,
      funding_usd: 23000000,
      min_mining_claims: MIN_MINING_CLAIMS,
      total_verified_global: totalVerifiedGlobal,
      per_ref_usd: perRefUsd,
      my_verified: myRec.verified,
      my_pending: myRec.pending,
      my_rank: myRank,
      my_share_usd: myShareUsd,
      ref_link: refLink,
      leaderboard,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
