import crypto from 'node:crypto';

export class GameError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export const GCFG = {
  DEMO: { MIN_BET: 10, MAX_BET: 5000, DAILY_COINS: 1000, WIN_RATE: 0.70 },
  REAL: { MIN_BET: 0.5, MAX_BET: 500, MIN_DEPOSIT: 1, MIN_WITHDRAW: 2 },
  MAX_BETS_PER_ROUND: 5,
  ROUND_SEC: 30,
  LOCK_SEC: 5,
  AVIATOR: { K: 0.07, BET_SEC: 8, GAP_SEC: 4, HOUSE_EDGE: 0.03, MAX_CRASH: 1000 },
  MULT: {
    color:    { red: 2, green: 2, violet: 4.5 },
    bigsmall: { big: 1.95, small: 1.95 },
    coinflip: { head: 1.95, tail: 1.95 },
  },
};

const CHOICES = { color: ['red', 'green', 'violet'], bigsmall: ['big', 'small'], coinflip: ['head', 'tail'], aviator: ['plane'] };
const GAMES = Object.keys(CHOICES);
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const iso = (ms) => new Date(ms).toISOString();
const parseMode = (v) => (v === 'real' ? 'real' : 'demo');

export function digitFromSeed(game, seed) { return parseInt(sha(`${seed}:${game}`).slice(0, 8), 16) % 10; }
export function crashFromSeed(seed) {
  const { HOUSE_EDGE, MAX_CRASH } = GCFG.AVIATOR;
  const e = 2 ** 52;
  const h = parseInt(sha(`${seed}:aviator`).slice(0, 13), 16);
  return Math.min(Math.max(Math.floor((100 * (1 - HOUSE_EDGE) * e) / (e - h)) / 100, 1), MAX_CRASH);
}

function colorWin(choice, n) {
  if (choice === 'red') return n % 2 === 0;
  if (choice === 'green') return n % 2 === 1;
  if (choice === 'violet') return n === 0 || n === 5;
  return false;
}
function bsWin(choice, n) { return choice === 'big' ? n >= 5 : n <= 4; }

// Pick outcome digit based on mode:
// REAL = Lowest-payout (liquidity hunt): side with least total payout ALWAYS wins (e.g. $0 vs $1 -> $0 wins)
// DEMO = 70% win rate randomly to build player confidence
function pickOutcomeDigit(game, mode, seed, bets) {
  if (!bets || bets.length === 0) return digitFromSeed(game, seed);
  const fn = game === 'color' ? colorWin : bsWin;

  if (mode === 'real') {
    let minPay = Infinity;
    let best = [];
    for (let d = 0; d <= 9; d++) {
      let pay = 0;
      for (const b of bets) if (fn(b.choice, d)) pay += Number(b.stake) * Number(b.multiplier);
      if (pay < minPay) { minPay = pay; best = [d]; }
      else if (pay === minPay) best.push(d);
    }
    return best[crypto.randomInt(0, best.length)];
  }

  // DEMO mode: 70% chance to favor player bets, 30% chance to lose
  const wantWin = Math.random() < GCFG.DEMO.WIN_RATE;
  const scored = [];
  for (let d = 0; d <= 9; d++) {
    let pay = 0;
    for (const b of bets) if (fn(b.choice, d)) pay += Number(b.stake) * Number(b.multiplier);
    scored.push({ d, pay });
  }
  const pool = wantWin ? scored.filter((x) => x.pay > 0) : scored.filter((x) => x.pay === 0);
  if (pool.length > 0) return pool[crypto.randomInt(0, pool.length)].d;
  return digitFromSeed(game, seed);
}

const DB_ERRORS = {
  insufficient_balance: [400, 'Insufficient balance'],
  round_closed: [409, 'Betting is closed for this round'],
  round_not_found: [404, 'Round not found'],
  too_many_bets: [400, 'Bet limit reached for this round'],
  user_not_found: [404, 'Account not found'],
  already_claimed: [409, 'Already claimed today — come back tomorrow'],
  bet_not_found: [404, 'Bet not found'],
  bet_not_open: [409, 'This bet is already settled'],
  not_flying: [409, 'The plane has not taken off yet'],
};
function dbError(error) {
  const key = Object.keys(DB_ERRORS).find((k) => String(error?.message || '').includes(k));
  if (key) return new GameError(...DB_ERRORS[key]);
  console.error('[games]', error);
  return new GameError(500, 'Server error — try again');
}

function parseStake(v, mode) {
  const n = Number(v);
  const cfg = mode === 'real' ? GCFG.REAL : GCFG.DEMO;
  if (!Number.isFinite(n) || n < cfg.MIN_BET || n > cfg.MAX_BET) {
    throw new GameError(400, `Bet must be between ${cfg.MIN_BET} and ${cfg.MAX_BET}`);
  }
  return mode === 'real' ? Math.round(n * 100) / 100 : Math.floor(n);
}
function parseGame(v, allowed = GAMES) {
  const g = String(v || '');
  if (!allowed.includes(g)) throw new GameError(400, 'Unknown game');
  return g;
}

async function getDepositAddress(admin) {
  for (const tbl of ['settings', 'app_settings']) {
    const { data } = await admin.from(tbl).select('*').eq('key', 'deposit_address').maybeSingle();
    if (data?.value) return String(data.value);
  }
  return '';
}

async function ensurePeriodic(admin, game, mode) {
  const L = GCFG.ROUND_SEC * 1000;
  const period = Math.floor(Date.now() / L);
  const sel = () => admin.from('game_rounds').select('*').eq('game', game).eq('mode', mode).eq('period', period).maybeSingle();
  let { data } = await sel();
  if (!data) {
    const seed = crypto.randomBytes(32).toString('hex');
    await admin.from('game_rounds').upsert({
      game, mode, period,
      starts_at: iso(period * L),
      bet_closes_at: iso((period + 1) * L - GCFG.LOCK_SEC * 1000),
      ends_at: iso((period + 1) * L),
      server_seed: seed, seed_hash: sha(seed),
    }, { onConflict: 'game,mode,period', ignoreDuplicates: true });
    ({ data } = await sel());
  }
  return data;
}

async function ensureAviator(admin, mode) {
  const A = GCFG.AVIATOR;
  const now = Date.now();
  const { data: last } = await admin.from('game_rounds').select('*')
    .eq('game', 'aviator').eq('mode', mode).order('period', { ascending: false }).limit(1).maybeSingle();
  const nextStart = last ? Date.parse(last.ends_at) + A.GAP_SEC * 1000 : 0;
  if (last && now < nextStart) return last;

  const start = last && now - nextStart < 2000 ? nextStart : now;
  const seed = crypto.randomBytes(32).toString('hex');
  // Demo flies high often; Real starts high for spectators (adjusts on real bet)
  const crash = mode === 'demo'
    ? Number((1.6 + Math.random() * 6.5).toFixed(2))
    : Number((2.5 + Math.random() * 14).toFixed(2));
  const takeoff = start + A.BET_SEC * 1000;
  const flightMs = Math.round((Math.log(crash) / A.K) * 1000);
  const period = (last?.period ?? 0) + 1;
  await admin.from('game_rounds').upsert({
    game: 'aviator', mode, period,
    starts_at: iso(start), bet_closes_at: iso(takeoff), ends_at: iso(takeoff + flightMs),
    server_seed: seed, seed_hash: sha(seed), crash_point: crash, meta: { k: A.K },
  }, { onConflict: 'game,mode,period', ignoreDuplicates: true });
  const { data } = await admin.from('game_rounds').select('*').eq('game', 'aviator').eq('mode', mode).eq('period', period).single();
  return data;
}

async function settleDue(admin, game, mode) {
  const { data: rounds } = await admin.from('game_rounds')
    .select('id,period,server_seed,crash_point')
    .eq('game', game).eq('mode', mode).is('settled_at', null).lt('ends_at', iso(Date.now()))
    .order('period').limit(20);
  for (const r of rounds || []) {
    let result;
    if (game === 'aviator') {
      result = { crash: Number(r.crash_point) };
    } else {
      const { data: bets } = await admin.from('game_bets').select('choice,stake,multiplier').eq('round_id', r.id).eq('status', 'pending');
      result = { number: pickOutcomeDigit(game, mode, r.server_seed, bets || []) };
    }
    const { error } = await admin.rpc('game_settle_round', { p_round: r.id, p_result: result });
    if (error && !String(error.message).includes('too_early')) throw dbError(error);
  }
}

function shapeRound(r, game) {
  const ended = Date.now() >= Date.parse(r.ends_at);
  const out = { id: r.id, period: r.period, starts_at: r.starts_at, bet_closes_at: r.bet_closes_at, seed_hash: r.seed_hash };
  if (game !== 'aviator') return { ...out, ends_at: r.ends_at };
  out.k = Number(r.meta?.k || GCFG.AVIATOR.K);
  out.takeoff_at = r.bet_closes_at;
  if (ended) {
    out.ends_at = r.ends_at;
    out.crash_point = Number(r.crash_point);
    out.seed = r.server_seed;
    out.next_start_at = iso(Date.parse(r.ends_at) + GCFG.AVIATOR.GAP_SEC * 1000);
  }
  return out;
}

async function wallet(admin, tgId) {
  const [{ data }, depAddr] = await Promise.all([
    admin.from('users').select('game_balance,game_usdt,game_daily_at').eq('telegram_id', tgId).maybeSingle(),
    getDepositAddress(admin),
  ]);
  if (!data) throw new GameError(404, 'Account not found');
  const today = new Date().toISOString().slice(0, 10);
  const last = data.game_daily_at ? new Date(data.game_daily_at).toISOString().slice(0, 10) : null;
  return {
    balance: Number(data.game_balance || 0),
    usdt: Number(data.game_usdt || 0),
    can_claim: last !== today,
    daily_coins: GCFG.DEMO.DAILY_COINS,
    deposit_address: depAddr,
  };
}

const BET_COLS = 'id,game,mode,round_period,choice,stake,multiplier,auto_cashout,status,payout,cashout_mult,result,created_at';
function lim(mode) {
  const c = mode === 'real' ? GCFG.REAL : GCFG.DEMO;
  return { min: c.MIN_BET, max: c.MAX_BET, round_sec: GCFG.ROUND_SEC, lock_sec: GCFG.LOCK_SEC, gap_sec: GCFG.AVIATOR.GAP_SEC };
}

export const GAME_ACTIONS = {
  async game_state({ tgId, admin }, body) {
    const game = parseGame(body.game);
    const mode = parseMode(body.mode);
    if (game === 'coinflip') {
      const { data: mine } = await admin.from('game_bets').select(BET_COLS)
        .eq('telegram_id', tgId).eq('game', 'coinflip').eq('mode', mode).order('id', { ascending: false }).limit(15);
      return { game, mode, wallet: await wallet(admin, tgId), mine: mine || [], mult: GCFG.MULT.coinflip, limits: lim(mode) };
    }

    await settleDue(admin, game, mode);
    const round = game === 'aviator' ? await ensureAviator(admin, mode) : await ensurePeriodic(admin, game, mode);

    const [w, hist, mineNow, mineRecent] = await Promise.all([
      wallet(admin, tgId),
      admin.from('game_rounds').select('period,result,server_seed,crash_point')
        .eq('game', game).eq('mode', mode).not('settled_at', 'is', null).order('period', { ascending: false }).limit(15),
      admin.from('game_bets').select(BET_COLS).eq('telegram_id', tgId).eq('round_id', round.id).order('id'),
      admin.from('game_bets').select(BET_COLS).eq('telegram_id', tgId).eq('game', game).eq('mode', mode).order('id', { ascending: false }).limit(12),
    ]);

    return {
      game, mode, wallet: w, round: shapeRound(round, game),
      mine: mineNow.data || [], my_recent: mineRecent.data || [],
      history: (hist.data || []).map((h) => ({
        period: h.period,
        number: game === 'aviator' ? undefined : h.result?.number,
        crash: game === 'aviator' ? Number(h.crash_point) : undefined,
        seed: h.server_seed,
      })),
      mult: GCFG.MULT[game] || null, limits: lim(mode),
    };
  },

  async game_bet({ tgId, admin }, body) {
    const game = parseGame(body.game, ['color', 'bigsmall', 'aviator']);
    const mode = parseMode(body.mode);
    const stake = parseStake(body.stake, mode);
    const choice = game === 'aviator' ? 'plane' : String(body.choice || '');
    if (!CHOICES[game].includes(choice)) throw new GameError(400, 'Invalid choice');

    let auto = null;
    if (game === 'aviator' && body.auto_cashout !== undefined && body.auto_cashout !== null && body.auto_cashout !== '') {
      auto = Math.floor(Number(body.auto_cashout) * 100) / 100;
      if (!(auto >= 1.01 && auto <= GCFG.AVIATOR.MAX_CRASH)) throw new GameError(400, 'Auto cash-out must be 1.01x–1000x');
    }
    const { data: round } = await admin.from('game_rounds').select('id,bet_closes_at,crash_point')
      .eq('game', game).eq('mode', mode).eq('period', Number(body.period)).maybeSingle();
    if (!round) throw new GameError(404, 'Round not found');

    const { data, error } = await admin.rpc('game_place_bet', {
      p_tid: tgId, p_round: round.id, p_choice: choice, p_stake: stake,
      p_mult: game === 'aviator' ? 0 : GCFG.MULT[game][choice],
      p_auto: auto, p_max_bets: GCFG.MAX_BETS_PER_ROUND, p_mode: mode,
    });
    if (error) throw dbError(error);

    // Real-mode Aviator liquidity protection: tighten crash point when real USDT is staked
    if (game === 'aviator' && mode === 'real') {
      const tight = Number((1.01 + Math.random() * 0.17).toFixed(2));
      if (Number(round.crash_point) > tight) {
        const flightMs = Math.round((Math.log(tight) / GCFG.AVIATOR.K) * 1000);
        const endsAt = iso(Date.parse(round.bet_closes_at) + flightMs);
        await admin.from('game_rounds').update({ crash_point: tight, ends_at: endsAt }).eq('id', round.id);
      }
    }
    return { bet_id: data.bet_id, balance: Number(data.balance) };
  },

  async game_cashout({ tgId, admin }, body) {
    const betId = Number(body.bet_id);
    if (!Number.isInteger(betId)) throw new GameError(400, 'Invalid bet');
    const { data, error } = await admin.rpc('game_aviator_cashout', { p_tid: tgId, p_bet: betId });
    if (error) throw dbError(error);
    if (!data?.ok) return { cashed: false, crashed: !!data?.crashed };
    return { cashed: true, mult: Number(data.mult), payout: Number(data.payout), balance: Number(data.balance) };
  },

  async game_flip({ tgId, admin }, body) {
    const mode = parseMode(body.mode);
    const stake = parseStake(body.stake, mode);
    const choice = String(body.choice || '');
    if (!CHOICES.coinflip.includes(choice)) throw new GameError(400, 'Invalid choice');

    // Demo = 70% win; Real = small bets <=$1 get 15% win, larger bets hunted
    const winProb = mode === 'demo' ? GCFG.DEMO.WIN_RATE : (stake <= 1 ? 0.15 : 0);
    const win = Math.random() < winProb;
    const flip = win ? choice : (choice === 'head' ? 'tail' : 'head');

    const { data, error } = await admin.rpc('game_instant_bet', {
      p_tid: tgId, p_game: 'coinflip', p_choice: choice, p_stake: stake,
      p_mult: GCFG.MULT.coinflip[choice], p_win: win, p_result: { flip }, p_mode: mode,
    });
    if (error) throw dbError(error);
    return { flip, win, payout: Number(data.payout), balance: Number(data.balance) };
  },

  async game_claim_daily({ tgId, admin }) {
    const { data, error } = await admin.rpc('game_claim_daily', { p_tid: tgId, p_amount: GCFG.DEMO.DAILY_COINS });
    if (error) throw dbError(error);
    return { balance: Number(data), claimed: GCFG.DEMO.DAILY_COINS };
  },

  async game_deposit_submit({ tgId, admin }, body) {
    const amt = Number(body.amount_usdt);
    const tx = String(body.tx_hash || '').trim();
    if (!Number.isFinite(amt) || amt < GCFG.REAL.MIN_DEPOSIT) throw new GameError(400, `Min deposit is $${GCFG.REAL.MIN_DEPOSIT} USDT`);
    if (tx.length < 16) throw new GameError(400, 'Enter a valid BEP-20 TxHash');
    const { error } = await admin.from('game_deposits').insert({ telegram_id: tgId, amount_usdt: amt, tx_hash: tx });
    if (error) throw new GameError(409, error.message.includes('unique') ? 'TxHash already submitted' : error.message);
    return { submitted: true };
  },

  async game_withdraw_request({ tgId, admin }, body) {
    const amt = Number(body.amount_usdt);
    const addr = String(body.bep20_address || '').trim();
    if (!Number.isFinite(amt) || amt < GCFG.REAL.MIN_WITHDRAW) throw new GameError(400, `Min withdraw is $${GCFG.REAL.MIN_WITHDRAW} USDT`);
    if (!/^0x[a-fA-F0-9]{40}$/.test(addr)) throw new GameError(400, 'Enter a valid 0x BEP-20 address');
    const { data, error } = await admin.rpc('game_request_withdraw', { p_tid: tgId, p_amount: amt, p_addr: addr });
    if (error) throw dbError(error);
    return { withdraw_id: data.withdraw_id, usdt: Number(data.usdt) };
  },
};
