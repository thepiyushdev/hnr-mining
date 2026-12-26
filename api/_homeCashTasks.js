const DAILY_LIMIT = 10;
const REWARD_CASH = 10;
const MIN_STAY_SEC = 30;
const SERVER_MIN_SEC = 29; // 1s grace for network jitter

const todayUtc = () => new Date().toISOString().slice(0, 10);

async function creditCashCoins(db, tgId, userId, currentBal, reward) {
  const { error: rpcErr } = await db.rpc('credit_offer_points', {
    p_telegram_id: tgId,
    p_amount: reward,
  });
  if (!rpcErr) {
    const { data: fresh } = await db
      .from('users')
      .select('offer_points')
      .eq('id', userId)
      .maybeSingle();
    return Number(fresh?.offer_points ?? currentBal + reward);
  }
  const nextBal = Number(currentBal || 0) + reward;
  await db.from('users').update({ offer_points: nextBal }).eq('id', userId);
  return nextBal;
}

export async function handleHomeCashTasks({ action, body, tgId, db, res }) {
  try {
    const today = todayUtc();
    const { data: uRow } = await db
      .from('users')
      .select('id, telegram_id, offer_points')
      .eq('telegram_id', tgId)
      .maybeSingle();

    if (!uRow) return res.status(404).json({ ok: false, error: 'User not found' });

    if (action === 'home_tasks_status') {
      const { data: rows } = await db
        .from('home_cash_tasks')
        .select('slot, status')
        .eq('telegram_id', tgId)
        .eq('task_date', today);

      const completedSlots = (rows || [])
        .filter((r) => r.status === 'completed')
        .map((r) => Number(r.slot))
        .sort((a, b) => a - b);

      return res.status(200).json({
        ok: true,
        today,
        limit: DAILY_LIMIT,
        reward: REWARD_CASH,
        min_seconds: MIN_STAY_SEC,
        completed_count: completedSlots.length,
        completed_slots: completedSlots,
        offer_points: Number(uRow.offer_points || 0),
      });
    }

    const slot = Number(body?.slot || 0);
    if (!Number.isInteger(slot) || slot < 1 || slot > DAILY_LIMIT) {
      return res.status(400).json({ ok: false, error: 'Invalid task slot' });
    }

    if (action === 'home_task_start') {
      const provider = body?.provider === 'adsgram' ? 'adsgram' : 'tads';
      const { data: existing } = await db
        .from('home_cash_tasks')
        .select('id, status')
        .eq('telegram_id', tgId)
        .eq('task_date', today)
        .eq('slot', slot)
        .maybeSingle();

      if (existing?.status === 'completed') {
        return res.status(400).json({ ok: false, already: true, error: 'Task already completed today' });
      }

      const nowIso = new Date().toISOString();
      const { error: upErr } = await db
        .from('home_cash_tasks')
        .upsert(
          {
            telegram_id: tgId,
            task_date: today,
            slot,
            provider,
            status: 'pending',
            started_at: nowIso,
            completed_at: null,
            reward: REWARD_CASH,
          },
          { onConflict: 'telegram_id,task_date,slot' }
        );

      if (upErr) return res.status(500).json({ ok: false, error: upErr.message });
      return res.status(200).json({ ok: true, slot, started_at: nowIso, min_seconds: MIN_STAY_SEC });
    }

    if (action === 'home_task_abort') {
      await db
        .from('home_cash_tasks')
        .update({ status: 'aborted', started_at: new Date().toISOString() })
        .eq('telegram_id', tgId)
        .eq('task_date', today)
        .eq('slot', slot)
        .eq('status', 'pending');

      return res.status(200).json({ ok: true, aborted: true });
    }

    if (action === 'home_task_complete') {
      const awaySec = Number(body?.away_seconds || 0);

      const { data: row } = await db
        .from('home_cash_tasks')
        .select('id, status, started_at, reward')
        .eq('telegram_id', tgId)
        .eq('task_date', today)
        .eq('slot', slot)
        .maybeSingle();

      if (!row) {
        return res.status(400).json({ ok: false, error: 'Task session not found. Open the task again.' });
      }
      if (row.status === 'completed') {
        return res.status(400).json({ ok: false, already: true, error: 'Already credited!' });
      }
      if (row.status !== 'pending') {
        return res.status(400).json({
          ok: false,
          too_early: true,
          error: 'Previous attempt was cancelled because you returned before 30s. Try again.',
        });
      }

      const elapsedSec = Math.floor((Date.now() - new Date(row.started_at).getTime()) / 1000);
      if (elapsedSec < SERVER_MIN_SEC || awaySec < MIN_STAY_SEC) {
        await db
          .from('home_cash_tasks')
          .update({ status: 'aborted' })
          .eq('id', row.id)
          .eq('status', 'pending');

        return res.status(400).json({
          ok: false,
          too_early: true,
          elapsed: Math.min(elapsedSec, awaySec || elapsedSec),
          error: `Returned too early (${Math.max(0, Math.min(elapsedSec, awaySec || elapsedSec))}s / ${MIN_STAY_SEC}s). Stay & join for at least 30 seconds!`,
        });
      }

      // Atomic transition pending -> completed (prevents double credit)
      const { data: updated } = await db
        .from('home_cash_tasks')
        .update({ status: 'completed', completed_at: new Date().toISOString() })
        .eq('id', row.id)
        .eq('status', 'pending')
        .select('id')
        .maybeSingle();

      if (!updated) {
        return res.status(400).json({ ok: false, already: true, error: 'Already credited!' });
      }

      const reward = Number(row.reward || REWARD_CASH);
      const nextBal = await creditCashCoins(db, tgId, uRow.id, Number(uRow.offer_points || 0), reward);

      const { count } = await db
        .from('home_cash_tasks')
        .select('id', { count: 'exact', head: true })
        .eq('telegram_id', tgId)
        .eq('task_date', today)
        .eq('status', 'completed');

      return res.status(200).json({
        ok: true,
        slot,
        reward,
        offer_points: nextBal,
        completed_count: Number(count || 0),
      });
    }

    return res.status(400).json({ ok: false, error: 'Unknown home task action' });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
