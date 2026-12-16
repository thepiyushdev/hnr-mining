// api/_games.js — Arcade engine for HanuraCoin "Play Coins" games.
//
// The leading underscore keeps Vercel from deploying this file as its own
// function, so you stay at 12 functions. It is imported by api/mining-hub.js,
// which routes every action starting with "game_" here.
//
// FAIRNESS MODEL (the same for every game):
//  • Every outcome is decided by crypto-random bytes, NEVER by what players bet.
//  • For round games the secret seed is created BEFORE betting opens; players
//    see sha256(seed) during the round and the seed itself after it ends, so
//    anyone can check the result was fixed in advance.
//  • Play Coins have no cash value and cannot be withdrawn or converted.
//
// Odds (all disclosed in the app's "Fair play" sheet):
//  Color   : number 0-9. Red = even (0,2,4,6,8) 2x · Green = odd (1,3,5,7,9) 2x · Violet = 0 or 5, 4.5x
//  BigSmall: number 0-9. Small 0-4 / Big 5-9, 1.95x
//  CoinFlip: 50/50, 1.95x
//  Aviator : crash multiplier from the standard crash curve, 3% house edge
//            (P[crash >= m] = 0.97 / m), so every cash-out target returns 97% on average.

import crypto from 'node:crypto';

export class GameError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export const GCFG = {
  MIN_BET: 10,
  MAX_BET: 5000,
  MAX_BETS_PER_ROUND: 5,
  DAILY_COINS: 1000,
  ROUND_SEC: 30,          // color + bigsmall
  LOCK_SEC: 5,            // betting locks this long before the round ends
  AVIATOR: { K: 0.07, BET_SEC: 8, GAP_SEC: 4, HOUSE_EDGE: 0.03, MAX_CRASH: 1000 },
  MULT: {
    color:    { red: 2, green: 2, violet: 4.5 },
    bigsmall: { big: 1.95, small: 1.95 },
    coinflip: { head: 1.95, tail: 1.95 },
  },
};

const CHOICES = {
  color: ['red', 'green', 'violet'],
  bigsmall: ['big', 'small'],
  coinflip: ['head', 'tail'],
  aviator: ['plane'],
};
const GAMES = Object.keys(CHOICES);

/* ───────────── pure helpers ───────────── */
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const iso = (ms) => new Date(ms).toISOString();

/** 0-9 from the round seed. Disclosed formula: parseInt(sha256(`${seed}:${game}`).slice(0,8),16) % 10 */
export function digitFromSeed(game, seed) {
  return parseInt(sha(`${seed}:${game}`).slice(0, 8), 16) % 10;
}

/** Standard crash curve with a fixed house edge. Independent of any bet. */
export function crashFromSeed(seed) {
  const { HOUSE_EDGE, MAX_CRASH } = GCFG.AVIATOR;
  const e = 2 ** 52;
  const h = parseInt(sha(`${seed}:aviator`).slice(0, 13), 16);
  const c = Math.floor((100 * (1 - HOUSE_EDGE) * e) / (e - h)) / 100;
  return Math.min(Math.max(c, 1), MAX_CRASH);
}

const DB_ERRORS = {
  insufficient_balance: [400, 'Not enough Play Coins'],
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

function parseStake(v) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < GCFG.MIN_BET || n > GCFG.MAX_BET) {
    throw new GameError(400, `Bet must be a whole number between ${GCFG.MIN_BET} and ${GCFG.MAX_BET}`);
  }
  return n;
}
function parseGame(v, allowed = GAMES) {
  const g = String(v || '');
  if (!allowed.includes(g)) throw new GameError(400, 'Unknown game');
  return g;
}

/* ───────────── rounds ───────────── */
async function ensurePeriodic(admin, game) {
  const L = GCFG.ROUND_SEC * 1000;
  const period = Math.floor(Date.now() / L);
  const sel = () => admin.from('game_rounds').select('*').eq('game', game).eq('period', period).maybeSingle();
  let { data } = await sel();
  if (!data) {
    const seed = crypto.randomBytes(32).toString('hex');
    await admin.from('game_rounds').upsert({
      game, period,
      starts_at: iso(period * L),
      bet_closes_at: iso((period + 1) * L - GCFG.LOCK_SEC * 1000),
      ends_at: iso((period + 1) * L),
      server_seed: seed, seed_hash: sha(seed),
    }, { onConflict: 'game,period', ignoreDuplicates: true });
    ({ data } = await sel());
  }
  return data;
}

async function ensureAviator(admin) {
  const A = GCFG.AVIATOR;
  const now = Date.now();
  const { data: last } = await admin.from('game_rounds').select('*')
    .eq('game', 'aviator').order('period', { ascending: false }).limit(1).maybeSingle();
  const nextStart = last ? Date.parse(last.ends_at) + A.GAP_SEC * 1000 : 0;
  if (last && now < nextStart) return last; // current round still flying / in result gap

  const start = last && now - nextStart < 2000 ? nextStart : now;
  const seed = crypto.randomBytes(32).toString('hex');
  const crash = crashFromSeed(seed);
  const takeoff = start + A.BET_SEC * 1000;
  const flightMs = Math.round((Math.log(crash) / A.K) * 1000); // multiplier(t) = e^(K·t)
  const period = (last?.period ?? 0) + 1;
  await admin.from('game_rounds').upsert({
    game: 'aviator', period,
    starts_at: iso(start), bet_closes_at: iso(takeoff), ends_at: iso(takeoff + flightMs),
    server_seed: seed, seed_hash: sha(seed), crash_point: crash, meta: { k: A.K },
  }, { onConflict: 'game,period', ignoreDuplicates: true });
  const { data } = await admin.from('game_rounds').select('*').eq('game', 'aviator').eq('period', period).single();
  return data;
}

/** Settle every finished round that still has an open ledger. Safe to call from any request. */
async function settleDue(admin, game) {
  const { data: rounds } = await admin.from('game_rounds')
    .select('id,period,server_seed,crash_point')
    .eq('game', game).is('settled_at', null).lt('ends_at', iso(Date.now()))
    .order('period').limit(20);
  for (const r of rounds || []) {
    const result = game === 'aviator'
      ? { crash: Number(r.crash_point) }
      : { number: digitFromSeed(game, r.server_seed) };
    const { error } = await admin.rpc('game_settle_round', { p_round: r.id, p_result: result });
    if (error && !String(error.message).includes('too_early')) throw dbError(error);
  }
}

/** What the client may see. Aviator hides the crash time/point until the plane has crashed. */
function shapeRound(r, game) {
  const ended = Date.now() >= Date.parse(r.ends_at);
  const out = {
    id: r.id, period: r.period, starts_at: r.starts_at,
    bet_closes_at: r.bet_closes_at, seed_hash: r.seed_hash,
  };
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
  const { data } = await admin.from('users').select('game_balance,game_daily_at').eq('telegram_id', tgId).maybeSingle();
  if (!data) throw new GameError(404, 'Account not found');
  const today = new Date().toISOString().slice(0, 10);
  const last = data.game_daily_at ? new Date(data.game_daily_at).toISOString().slice(0, 10) : null;
  return { balance: Number(data.game_balance || 0), can_claim: last !== today, daily_coins: GCFG.DAILY_COINS };
}

const BET_COLS = 'id,game,round_period,choice,stake,multiplier,auto_cashout,status,payout,cashout_mult,result,created_at';

/* ───────────── actions ───────────── */
export const GAME_ACTIONS = {
  async game_state({ tgId, admin }, body) {
    const game = parseGame(body.game);
    if (game === 'coinflip') {
      const { data: mine } = await admin.from('game_bets').select(BET_COLS)
        .eq('telegram_id', tgId).eq('game', 'coinflip').order('id', { ascending: false }).limit(15);
      return { game, wallet: await wallet(admin, tgId), mine: mine || [], mult: GCFG.MULT.coinflip, limits: lim() };
    }

    await settleDue(admin, game);
    const round = game === 'aviator' ? await ensureAviator(admin) : await ensurePeriodic(admin, game);

    const [w, hist, mineNow, mineRecent] = await Promise.all([
      wallet(admin, tgId),
      admin.from('game_rounds').select('period,result,server_seed,crash_point')
        .eq('game', game).not('settled_at', 'is', null).order('period', { ascending: false }).limit(12),
      admin.from('game_bets').select(BET_COLS).eq('telegram_id', tgId).eq('round_id', round.id).order('id'),
      admin.from('game_bets').select(BET_COLS).eq('telegram_id', tgId).eq('game', game).order('id', { ascending: false }).limit(12),
    ]);

    return {
      game, wallet: w, round: shapeRound(round, game),
      mine: mineNow.data || [], my_recent: mineRecent.data || [],
      history: (hist.data || []).map((h) => ({
        period: h.period,
        number: game === 'aviator' ? undefined : h.result?.number,
        crash: game === 'aviator' ? Number(h.crash_point) : undefined,
        seed: h.server_seed,
      })),
      mult: GCFG.MULT[game] || null, limits: lim(),
    };
  },

  async game_bet({ tgId, admin }, body) {
    const game = parseGame(body.game, ['color', 'bigsmall', 'aviator']);
    const stake = parseStake(body.stake);
    const choice = game === 'aviator' ? 'plane' : String(body.choice || '');
    if (!CHOICES[game].includes(choice)) throw new GameError(400, 'Invalid choice');

    let auto = null;
    if (game === 'aviator' && body.auto_cashout !== undefined && body.auto_cashout !== null && body.auto_cashout !== '') {
      auto = Math.floor(Number(body.auto_cashout) * 100) / 100;
      if (!(auto >= 1.01 && auto <= GCFG.AVIATOR.MAX_CRASH)) throw new GameError(400, 'Auto cash-out must be between 1.01x and 1000x');
    }
    const { data: round } = await admin.from('game_rounds').select('id')
      .eq('game', game).eq('period', Number(body.period)).maybeSingle();
    if (!round) throw new GameError(404, 'Round not found');

    const { data, error } = await admin.rpc('game_place_bet', {
      p_tid: tgId, p_round: round.id, p_choice: choice, p_stake: stake,
      p_mult: game === 'aviator' ? 0 : GCFG.MULT[game][choice],
      p_auto: auto, p_max_bets: GCFG.MAX_BETS_PER_ROUND,
    });
    if (error) throw dbError(error);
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
    const stake = parseStake(body.stake);
    const choice = String(body.choice || '');
    if (!CHOICES.coinflip.includes(choice)) throw new GameError(400, 'Invalid choice');
    const flip = crypto.randomInt(0, 2) === 0 ? 'head' : 'tail';   // uniform 50/50, ignores the bet
    const win = flip === choice;
    const { data, error } = await admin.rpc('game_instant_bet', {
      p_tid: tgId, p_game: 'coinflip', p_choice: choice, p_stake: stake,
      p_mult: GCFG.MULT.coinflip[choice], p_win: win, p_result: { flip },
    });
    if (error) throw dbError(error);
    return { flip, win, payout: Number(data.payout), balance: Number(data.balance) };
  },

  async game_claim_daily({ tgId, admin }) {
    const { data, error } = await admin.rpc('game_claim_daily', { p_tid: tgId, p_amount: GCFG.DAILY_COINS });
    if (error) throw dbError(error);
    return { balance: Number(data), claimed: GCFG.DAILY_COINS };
  },
};

function lim() {
  return { min: GCFG.MIN_BET, max: GCFG.MAX_BET, round_sec: GCFG.ROUND_SEC, lock_sec: GCFG.LOCK_SEC, gap_sec: GCFG.AVIATOR.GAP_SEC };
}
