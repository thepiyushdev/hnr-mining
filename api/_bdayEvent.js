// 3-Day Birthday Special Window: 25 Dec 2026 00:00 IST -> 28 Dec 2026 00:00 IST
const START_ISO = '2026-12-24T18:30:00.000Z';
const END_ISO = '2026-12-27T18:30:00.000Z';
const MIN_QUALIFY_OFFERS = 30;
const MIN_REF_POINTS = 100000;

export async function handleBdayEvent({ tgId, db, res }) {
  try {
    const [{ data: subs }, { data: me }] = await Promise.all([
      db
        .from('mega_submissions')
        .select('telegram_id')
        .eq('status', 'approved')
        .gte('created_at', START_ISO)
        .lte('created_at', END_ISO),
      db
        .from('users')
        .select('id, telegram_id, ref_code')
        .eq('telegram_id', tgId)
        .maybeSingle(),
    ]);

    const counts = new Map();
    for (const row of subs || []) {
      const k = String(row.telegram_id || '');
      if (!k) continue;
      counts.set(k, (counts.get(k) || 0) + 1);
    }

    const participants = counts.size;
    let qualified = 0;
    for (const c of counts.values()) {
      if (c >= MIN_QUALIFY_OFFERS) qualified++;
    }
    const myOffers = counts.get(String(tgId)) || 0;

    // Count referrals who joined during the 3-day campaign window (even if they hit 100k later)
    let myRefsTotal = 0;
    let myRefs100k = 0;
    if (me) {
      const keys = [...new Set([me.id, me.telegram_id, me.ref_code].filter(Boolean).map(String))];
      if (keys.length) {
        const { data: refs } = await db
          .from('users')
          .select('id, points')
          .in('referred_by', keys)
          .gte('created_at', START_ISO)
          .lte('created_at', END_ISO);

        if (Array.isArray(refs)) {
          myRefsTotal = refs.length;
          myRefs100k = refs.filter((r) => Number(r.points || 0) >= MIN_REF_POINTS).length;
        }
      }
    }

    return res.status(200).json({
      ok: true,
      start_iso: START_ISO,
      end_iso: END_ISO,
      prize_pool_inr: 10000,
      min_qualify: MIN_QUALIFY_OFFERS,
      participants,
      qualified,
      my_offers: myOffers,
      my_refs_total: myRefsTotal,
      my_refs_100k: myRefs100k,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
