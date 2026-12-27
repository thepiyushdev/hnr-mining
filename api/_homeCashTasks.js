const DAILY_LIMIT = 10;
const REWARD_CASH = 10;
const MIN_STAY_SEC = 30;
const SERVER_MIN_SEC = 28;
const ADSGRAM_COOLDOWN_SEC = 12;

// Daily reset at 12:00 AM IST
const todayIst = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

async function creditCashCoins(db, tgId, userId, currentBal, reward, txId) {
  const { data: rpcData, error: rpcErr } = await db.rpc('credit_offer_points', {
    p_tg_id: tgId,
    p_hnr: reward,
    p_source: 'home_cash_task',
    p_tx_id: txId,
    p_usd: 0,
  });

  if (!rpcErr && rpcData?.ok) {
    const { data: fresh } = await db
      .from('users')
      .select('offer_points')
      .eq('id', userId)
      .maybeSingle();
    return Number(fresh?.offer_points ?? currentBal + reward);
  }

  const { data: freshBefore } = await db
    .from('users')
    .select('offer_points')
    .eq('id', userId)
    .maybeSingle();
  const baseBal = Number(freshBefore?.offer_points ?? currentBal ?? 0);
  const nextBal = baseBal + reward;

  const { error: updErr } = await db
    .from('users')
    .update({ offer_points: nextBal })
    .eq('id', userId);
  if (updErr) {
    throw new Error(`Cash Mode balance update failed: ${updErr.message}`);
  }

  await db
    .from('offer_credits')
    .insert({
      telegram_id: tgId,
      hnr_amount: reward,
      source: 'home_cash_task',
      tx_id: txId,
      usd_amount: 0,
    })
    .catch(() => {});

  return nextBal;
}

export async function handleHomeCashTasks({ action, body, tgId, db, res }) {
  try {
    const today = todayIst();
    const { data: uRow } = await db
      .from('users')
      .select('id, telegram_id, offer_points')
      .eq('telegram_id', tgId)
      .maybeSingle();

    if (!uRow) return res.status(404).json({ ok: false, error: 'User not found' });

    if (action === 'home_tasks_status') {
      const [{ data: rows }, { data: fps }] = await Promise.all([
        db
          .from('home_cash_tasks')
          .select('slot, status')
          .eq('telegram_id', tgId)
          .eq('task_date', today),
        db
          .from('home_cash_task_fingerprints')
          .select('fingerprint')
          .eq('telegram_id', tgId)
          .eq('provider', 'tads')
          .order('created_at', { ascending: false })
          .limit(500),
      ]);

      const completedSlots = (rows || [])
        .filter((r) => r.status === 'completed')
        .map((r) => Number(r.slot))
        .sort((a, b) => a - b);

      const doneFingerprints = (fps || []).map((f) => f.fingerprint).filter(Boolean);

      return res.status(200).json({
        ok: true,
        today,
        limit: DAILY_LIMIT,
        reward: REWARD_CASH,
        min_seconds: MIN_STAY_SEC,
        completed_count: completedSlots.length,
        completed_slots: completedSlots,
        done_fingerprints: doneFingerprints,
        offer_points: Number(uRow.offer_points || 0),
      });
    }

    const slot = Number(body?.slot || 0);
    if (!Number.isInteger(slot) || slot < 1 || slot > DAILY_LIMIT) {
      return res.status(400).json({ ok: false, error: 'Invalid task slot' });
    }

    const provider = body?.provider === 'adsgram' ? 'adsgram' : 'tads';
    const fingerprint = String(body?.fingerprint || '').trim().slice(0, 180);
    const taskLabel = String(body?.task_label || '').trim().slice(0, 120);

    if (action === 'home_task_start') {
      const { count: doneToday } = await db
        .from('home_cash_tasks')
        .select('id', { count: 'exact', head: true })
        .eq('telegram_id', tgId)
        .eq('task_date', today)
        .eq('status', 'completed');

      if (Number(doneToday || 0) >= DAILY_LIMIT) {
        return res.status(400).json({
          ok: false,
          limit_reached: true,
          error: 'Daily limit reached (10/10). Come back after 12:00 AM IST!',
        });
      }

      if (provider === 'tads' && fingerprint) {
        const { data: dup } = await db
          .from('home_cash_task_fingerprints')
          .select('id')
          .eq('telegram_id', tgId)
          .eq('fingerprint', fingerprint)
          .maybeSingle();

        if (dup) {
          return res.status(400).json({
            ok: false,
            duplicate: true,
            error: 'Already completed this Tads task before! Load a new task.',
          });
        }
      }

      const { data: existing } = await db
        .from('home_cash_tasks')
        .select('id, status')
        .eq('telegram_id', tgId)
        .eq('task_date', today)
        .eq('slot', slot)
        .maybeSingle();

      if (existing?.status === 'completed') {
        return res.status(400).json({ ok: false, already: true, error: 'Task slot already completed today' });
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
      const { count: doneToday } = await db
        .from('home_cash_tasks')
        .select('id', { count: 'exact', head: true })
        .eq('telegram_id', tgId)
        .eq('task_date', today)
        .eq('status', 'completed');

      if (Number(doneToday || 0) >= DAILY_LIMIT) {
        return res.status(400).json({
          ok: false,
          limit_reached: true,
          error: 'Daily limit reached (10/10 tasks). Come back tomorrow!',
        });
      }

      const nowIso = new Date().toISOString();

      // Mode A: AdsGram verified completion (only fired by official <adsgram-task> reward event)
      if (provider === 'adsgram') {
        const { data: existing } = await db
          .from('home_cash_tasks')
          .select('id, status')
          .eq('telegram_id', tgId)
          .eq('task_date', today)
          .eq('slot', slot)
          .maybeSingle();

        if (existing?.status === 'completed') {
          return res.status(400).json({ ok: false, already: true, error: 'Already credited!' });
        }

        // Anti-spam cooldown between consecutive completions
        const { data: lastDone } = await db
          .from('home_cash_tasks')
          .select('completed_at')
          .eq('telegram_id', tgId)
          .eq('task_date', today)
          .eq('status', 'completed')
          .order('completed_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (lastDone?.completed_at) {
          const diffSec = Math.floor((Date.now() - new Date(lastDone.completed_at).getTime()) / 1000);
          if (diffSec < ADSGRAM_COOLDOWN_SEC) {
            return res.status(429).json({
              ok: false,
              error: `Please wait ${ADSGRAM_COOLDOWN_SEC - diffSec}s before claiming the next task.`,
            });
          }
        }

        if (!existing) {
          const { error: insErr } = await db.from('home_cash_tasks').insert({
            telegram_id: tgId,
            task_date: today,
            slot,
            provider: 'adsgram',
            status: 'completed',
            started_at: nowIso,
            completed_at: nowIso,
            reward: REWARD_CASH,
          });
          if (insErr) {
            if (insErr.code === '23505') {
              return res.status(400).json({ ok: false, already: true, error: 'Already credited!' });
            }
            return res.status(500).json({ ok: false, error: insErr.message });
          }
        } else {
          const { data: updated } = await db
            .from('home_cash_tasks')
            .update({ provider: 'adsgram', status: 'completed', completed_at: nowIso, reward: REWARD_CASH })
            .eq('id', existing.id)
            .neq('status', 'completed')
            .select('id')
            .maybeSingle();
          if (!updated) {
            return res.status(400).json({ ok: false, already: true, error: 'Already credited!' });
          }
        }

        const txId = `home_task_${today}_s${slot}_${tgId}`;
        const nextBal = await creditCashCoins(db, tgId, uRow.id, Number(uRow.offer_points || 0), REWARD_CASH, txId);

        return res.status(200).json({
          ok: true,
          slot,
          reward: REWARD_CASH,
          offer_points: nextBal,
          completed_count: Number(doneToday || 0) + 1,
        });
      }

      // Mode B: Tads strict flow (requires real onClickReward -> home_task_start + 30s server elapsed)
      const { data: row } = await db
        .from('home_cash_tasks')
        .select('id, status, started_at, reward, provider')
        .eq('telegram_id', tgId)
        .eq('task_date', today)
        .eq('slot', slot)
        .maybeSingle();

      if (!row || row.provider !== 'tads') {
        return res.status(400).json({ ok: false, error: 'Open the ad task first to start tracking.' });
      }
      if (row.status === 'completed') {
        return res.status(400).json({ ok: false, already: true, error: 'Already credited!' });
      }
      if (row.status !== 'pending') {
        return res.status(400).json({ ok: false, error: 'Task session expired. Open the task again.' });
      }

      const elapsedSec = Math.floor((Date.now() - new Date(row.started_at).getTime()) / 1000);
      if (elapsedSec < SERVER_MIN_SEC) {
        const remaining = Math.max(1, MIN_STAY_SEC - elapsedSec);
        return res.status(400).json({
          ok: false,
          too_early: true,
          elapsed: elapsedSec,
          remaining,
          error: `Please stay on the task ${remaining}s more (${elapsedSec}s / ${MIN_STAY_SEC}s)!`,
        });
      }

      if (fingerprint) {
        const { error: fpErr } = await db.from('home_cash_task_fingerprints').insert({
          telegram_id: tgId,
          provider: 'tads',
          fingerprint,
          task_label: taskLabel,
        });

        if (fpErr) {
          if (fpErr.code === '23505') {
            await db.from('home_cash_tasks').update({ status: 'aborted' }).eq('id', row.id);
            return res.status(400).json({
              ok: false,
              duplicate: true,
              error: 'You already completed this Tads task before! Load a new task.',
            });
          }
          return res.status(500).json({ ok: false, error: fpErr.message });
        }
      }

      const { data: updated } = await db
        .from('home_cash_tasks')
        .update({ status: 'completed', completed_at: nowIso })
        .eq('id', row.id)
        .eq('status', 'pending')
        .select('id')
        .maybeSingle();

      if (!updated) {
        return res.status(400).json({ ok: false, already: true, error: 'Already credited!' });
      }

      const reward = Number(row.reward || REWARD_CASH);
      const txId = `home_task_${today}_s${slot}_${tgId}`;
      const nextBal = await creditCashCoins(db, tgId, uRow.id, Number(uRow.offer_points || 0), reward, txId);

      return res.status(200).json({
        ok: true,
        slot,
        reward,
        fingerprint,
        offer_points: nextBal,
        completed_count: Number(doneToday || 0) + 1,
      });
    }

    return res.status(400).json({ ok: false, error: 'Unknown home task action' });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
