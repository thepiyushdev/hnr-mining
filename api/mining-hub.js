// api/mining-hub.js — HanuraCoin Mining Hub (Vercel serverless, ESM)
//
// Actions: get_mining_state · start_mine · claim_mine · claim_streak
//          activate_boost · claim_ref_milestone
//          game_* (Arcade: game_state · game_bet · game_cashout · game_flip · game_claim_daily → api/_games.js)
//
// Design rules
//  • Identity comes ONLY from Telegram initData (HMAC-SHA256 with BOT_TOKEN).
//  • Mining, the 7-day check-in and referral verification already live in your
//    existing Supabase RPCs. This endpoint calls those RPCs *as the user*
//    (their access_token) instead of re-implementing them, so reward rules stay
//    in one place and old + new screens can never disagree.
//  • Anything the hub adds on top (2x bonus, Day-7 cash, starter bonus, ladder)
//    is paid through the atomic hub_* SQL functions (service role only), each
//    guarded by a unique row, so retries and double-taps can't pay twice.
//
// Env (Vercel): BOT_TOKEN, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY
//   (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are accepted as fallbacks.)

import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { GAME_ACTIONS, GameError } from './_games.js'; // Arcade games (underscore = not its own Vercel function)

/* ───────────────────────── Tunables ───────────────────────── */
const CFG = {
  BOOST_MINUTES: 120,
  BOOST_MULT: 2,
  STARTER_BONUS: 500,                 // one-time Mining HNR
  STARTER_REQUIRES_ACTIVE_REF: false, // true = quest step 3 needs a friend who already mined
  DAY7_CASH_BONUS: 20,                // Cash HNR (offer_points) on top of the normal Day-7 reward
  LADDER: [                           // Mining HNR; "target" = ACTIVE referrals
    { target: 1,  reward: 300 },
    { target: 3,  reward: 1000 },
    { target: 5,  reward: 2000 },
    { target: 10, reward: 5000 },
    { target: 25, reward: 15000 },
  ],
  FRIENDS_LIMIT: 100,
  INITDATA_MAX_AGE_SEC: 24 * 3600,
};

/* ───────────────────────── Plumbing ───────────────────────── */
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const env = () => ({
  url: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
  service: process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY,
  anon: process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY,
  bot: process.env.BOT_TOKEN,
});
const NO_SESSION = { auth: { persistSession: false, autoRefreshToken: false } };

let _admin;
function getAdmin() {
  const { url, service } = env();
  if (!url || !service) throw new Error('Supabase service env vars missing');
  return (_admin ??= createClient(url, service, NO_SESSION));
}

/** Telegram WebApp initData check. Returns the Telegram user object or null. */
function verifyInitData(initData) {
  const { bot } = env();
  if (!bot || !initData || typeof initData !== 'string') return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');
  const dataCheck = [...params.entries()]
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(bot).digest();
  const calc = crypto.createHmac('sha256', secret).update(dataCheck).digest('hex');
  const a = Buffer.from(calc, 'hex');
  const b = Buffer.from(hash, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const age = Math.floor(Date.now() / 1000) - Number(params.get('auth_date') || 0);
  if (!(age >= 0 ? age <= CFG.INITDATA_MAX_AGE_SEC : age > -60)) return null;
  try {
    const user = JSON.parse(params.get('user') || 'null');
    return user && user.id ? user : null;
  } catch { return null; }
}

/** Verifies Telegram identity, then binds the Supabase session to the same user. */
async function authenticate(body) {
  const tgUser = verifyInitData(body.initData);
  if (!tgUser) throw new HttpError(401, 'Open HanuraCoin from Telegram to continue');
  if (!body.access_token) throw new HttpError(401, 'Session expired — reopen the app');

  const { url, anon } = env();
  if (!url || !anon) throw new Error('Supabase anon env vars missing');
  const user = createClient(url, anon, {
    ...NO_SESSION,
    global: { headers: { Authorization: `Bearer ${body.access_token}` } },
  });

  const { data: profile, error } = await user.rpc('get_profile');
  if (error || !profile) throw new HttpError(401, 'Session expired — reopen the app');
  // The token must belong to the same Telegram account that signed initData.
  if (String(profile.telegram_id) !== String(tgUser.id)) throw new HttpError(403, 'Account mismatch');

  return { tgId: Number(tgUser.id), admin: getAdmin(), user, profile };
}

/** Calls one of YOUR existing RPCs as the signed-in user. */
async function rpc(ctx, fn, args) {
  const { data, error } = args === undefined ? await ctx.user.rpc(fn) : await ctx.user.rpc(fn, args);
  if (error) throw new HttpError(400, error.message || 'Action failed');
  return data;
}

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const ms = (v) => (v ? new Date(v).getTime() : 0);

/* ───────────────────────── Hub state ───────────────────────── */
async function getHub(ctx) {
  await ctx.admin
    .from('hub_user_state')
    .upsert({ telegram_id: ctx.tgId }, { onConflict: 'telegram_id', ignoreDuplicates: true });
  const { data, error } = await ctx.admin
    .from('hub_user_state').select('*').eq('telegram_id', ctx.tgId).single();
  if (error) throw error;
  return data;
}

function boostView(hub) {
  return {
    active: ms(hub.boost_until) > Date.now(),
    from: hub.boost_from,    // kept after expiry: a session may still overlap it
    until: hub.boost_until,
    mult: Number(hub.boost_mult) || CFG.BOOST_MULT,
    count: hub.boost_count,
  };
}

/** Day-7 Cash bonus. Works for check-ins claimed here OR on the Tasks tab. */
async function settleDay7(ctx, checkin) {
  const streak = Number(checkin?.streak || 0);
  if (!checkin?.claimed_today || streak < 1 || streak % 7 !== 0) return 0;
  const day = new Date().toISOString().slice(0, 10); // UTC day, same clock as the check-in
  const { data, error } = await ctx.admin.rpc('hub_streak_bonus', {
    p_tid: ctx.tgId, p_day: day, p_offer: CFG.DAY7_CASH_BONUS,
  });
  if (error) throw error;
  return data ? CFG.DAY7_CASH_BONUS : 0;
}

/** Starter Quest: 3 steps, one-time bonus, auto-granted the moment all 3 are done. */
async function settleStarter(ctx, state, hub) {
  const bonus = CFG.STARTER_BONUS;
  if (hub.starter_claimed_at) return { show: false, steps: [true, true, true], bonus, just_granted: false };

  const p = ctx.profile;
  const invited = (p.referrals || []).length;
  const active = Number(p.verified_refs || 0);
  const steps = [
    Number(p.sessions_done || 0) >= 1 || !!state?.session?.id,   // started a first mine
    Number(hub.boost_count || 0) >= 1,                           // used a 2x boost
    (CFG.STARTER_REQUIRES_ACTIVE_REF ? active : invited) >= 1,   // invited a friend
  ];
  if (!steps.every(Boolean)) return { show: true, steps, bonus, just_granted: false };

  const { data, error } = await ctx.admin.rpc('hub_grant_starter', { p_tid: ctx.tgId, p_amount: bonus });
  if (error) throw error;
  return { show: false, steps, bonus, just_granted: !!data };
}

function referralView(ctx, claims) {
  const claimed = new Set(claims.map((c) => Number(c.milestone)));
  const active = Number(ctx.profile.verified_refs || 0);
  const all = ctx.profile.referrals || [];
  return {
    ref_code: ctx.profile.ref_code,
    active,
    total: all.length,
    pending: Math.max(0, all.length - active),
    ladder: CFG.LADDER.map((t) => ({
      ...t,
      claimed: claimed.has(t.target),
      ready: active >= t.target && !claimed.has(t.target),
    })),
    friends: all.slice(0, CFG.FRIENDS_LIMIT).map((r) => ({ name: r.name || 'Friend', active: !!r.verified })),
    ladder_earned: claims.reduce((s, c) => s + Number(c.reward || 0), 0),
  };
}

/** One standard response for every action, so the UI always re-renders from fresh truth. */
async function snapshot(ctx, { withRefs = false, extra = {}, state } = {}) {
  const [st, checkin, hub] = await Promise.all([
    state ?? rpc(ctx, 'get_state'),
    rpc(ctx, 'get_checkin_status'),
    getHub(ctx),
  ]);
  const cash_bonus = await settleDay7(ctx, checkin);
  const starter = await settleStarter(ctx, st, hub);

  let referral;
  if (withRefs) {
    const { data, error } = await ctx.admin
      .from('hub_milestone_claims').select('milestone,reward').eq('telegram_id', ctx.tgId);
    if (error) throw error;
    referral = referralView(ctx, data || []);
    const { data: me } = await ctx.admin.from('users').select('id').eq('telegram_id', ctx.tgId).maybeSingle();
    let launchFriends = [];
    if (me?.id) {
      const { data: refs } = await ctx.admin
        .from('users')
        .select('first_name,username,points')
        .eq('referred_by', me.id)
        .order('points', { ascending: false })
        .limit(50);
      launchFriends = (refs || []).map((u) => {
        const pts = Math.floor(Number(u.points || 0));
        return { name: u.first_name || u.username || 'Miner', points: pts, qualified: pts >= 50000 };
      });
    }
    const qualified = launchFriends.filter((x) => x.qualified).length;
    referral.launch_reward = {
      per_ref: 0.5,
      target_hnr: 50000,
      qualified,
      total_usdt: Number((qualified * 0.5).toFixed(2)),
      friends: launchFriends,
    };
  }

  return {
    state: st,
    checkin,
    boost: boostView(hub),
    starter,
    cash_bonus,
    config: {
      boost_minutes: CFG.BOOST_MINUTES, boost_mult: CFG.BOOST_MULT,
      starter_bonus: CFG.STARTER_BONUS, day7_cash: CFG.DAY7_CASH_BONUS,
    },
    ...(referral ? { referral } : {}),
    ...extra,
  };
}

/* ───────────────────────── Actions ───────────────────────── */
const ACTIONS = {
  async get_mining_state(ctx, body) {
    return snapshot(ctx, { withRefs: !!body.include_referrals });
  },

  async start_mine(ctx) {
    await rpc(ctx, 'start_mining');
    return snapshot(ctx);
  },

  async claim_mine(ctx) {
    const before = await rpc(ctx, 'get_state');
    const ses = before?.session?.id && !before.session.claimed ? before.session : null;

    const claimRes = await rpc(ctx, 'claim_mining'); // throws "not ready" if the countdown isn't done
    const after = await rpc(ctx, 'get_state');
    const hub = await getHub(ctx);

    // Reward as paid by your RPC (return value first, then the session row Home.jsx already reads).
    const base = Number(
      (typeof claimRes === 'number' ? claimRes : claimRes?.reward) ?? after?.session?.reward ?? 0
    );

    // 2x boost bonus = base reward × (share of the session that overlapped the boost) × (mult − 1)
    let bonus = 0;
    if (ses && base > 0 && hub.boost_from && hub.boost_until) {
      const st = ms(ses.started_at), en = ms(ses.ends_at);
      const overlap = Math.max(0, Math.min(en, ms(hub.boost_until)) - Math.max(st, ms(hub.boost_from)));
      const frac = en > st ? overlap / (en - st) : 0;
      bonus = round2(base * frac * ((Number(hub.boost_mult) || CFG.BOOST_MULT) - 1));
      if (bonus > 0) {
        const { data, error } = await ctx.admin.rpc('hub_apply_boost_bonus', {
          p_tid: ctx.tgId, p_session: String(ses.id), p_base: base, p_bonus: bonus,
        });
        if (error) throw error;
        if (!data) bonus = 0; // already paid for this session
      }
    }
    return snapshot(ctx, { state: after, extra: { claimed: { reward: base, boost_bonus: bonus } } });
  },

  async claim_streak(ctx) {
    const res = await rpc(ctx, 'claim_daily_checkin'); // your existing rule: rewards, UTC day, reset
    return snapshot(ctx, { extra: { streak_claim: res } }); // snapshot pays the Day-7 cash bonus
  },

  async activate_boost(ctx) {
    const { data, error } = await ctx.admin.rpc('hub_activate_boost', {
      p_tid: ctx.tgId, p_minutes: CFG.BOOST_MINUTES, p_mult: CFG.BOOST_MULT,
    });
    if (error) throw error;
    if (!data) throw new HttpError(409, '2x boost is already running');
    return snapshot(ctx, { extra: { boost_started: true } });
  },

  async claim_ref_milestone(ctx, body) {
    const tier = CFG.LADDER.find((t) => t.target === Number(body.milestone));
    if (!tier) throw new HttpError(400, 'Unknown milestone');
    const active = Number(ctx.profile.verified_refs || 0); // fresh: loaded in authenticate()
    if (active < tier.target) {
      throw new HttpError(400, `Needs ${tier.target} active friends — you have ${active}`);
    }
    const { data, error } = await ctx.admin.rpc('hub_claim_milestone', {
      p_tid: ctx.tgId, p_milestone: tier.target, p_points: tier.reward,
    });
    if (error) throw error;
    if (!data) throw new HttpError(409, 'Milestone already claimed');
    return snapshot(ctx, { withRefs: true, extra: { milestone_claimed: tier } });
  },
};

/* ───────────────────────── Handler ───────────────────────── */
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'POST only' });
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    // Arcade games only need the Telegram identity (initData), not a Supabase session.
    const gameAction = GAME_ACTIONS[body.action];
    if (gameAction) {
      const tgUser = verifyInitData(body.initData);
      if (!tgUser) throw new HttpError(401, 'Open HanuraCoin from Telegram to continue');
      const out = await gameAction({ tgId: Number(tgUser.id), admin: getAdmin() }, body);
      return res.status(200).json({ ok: true, server_time: new Date().toISOString(), ...out });
    }

    const action = ACTIONS[body.action];
    if (!action) throw new HttpError(400, 'Unknown action');
    const ctx = await authenticate(body);
    const out = await action(ctx, body);
    return res.status(200).json({ ok: true, server_time: new Date().toISOString(), ...out });
  } catch (e) {
    const status = e instanceof HttpError || e instanceof GameError ? e.status : 500;
    if (status >= 500) console.error('[mining-hub]', e);
    return res.status(status).json({ ok: false, error: status >= 500 ? 'Server error — try again' : e.message });
  }
}
