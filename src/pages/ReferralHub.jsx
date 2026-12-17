/* ReferralHub — "Invite & Earn". Drop-in replacement for the Refer tab (no props).
   The original Refer.jsx is still fully available under the "All rewards" segment,
   so its milestones, +500 invite bonus info and friends list are not lost. */
import { useEffect, useState, useCallback } from 'react';
import { Send, Copy, Users, Trophy, CheckCircle2, Lock, Gift, RefreshCw } from 'lucide-react';
import { hubCall, haptic } from '../lib/hub';
import { useAds } from '../hooks/useAds.jsx';
import { refLink } from '../lib/tg';
import { Sk, toast, copyText, celebrate, f } from '../components/ui.jsx';
import Refer from './Refer.jsx';

const DARK = 'rounded-3xl border border-emerald-500/20 bg-[#07110B] text-emerald-50';
const INVITE_TEXT =
  "⛏️ I'm mining free $HNR on HanuraCoin — one tap every 3 hours, no hardware. Join with my link and start earning 🚀";

/* Ladder progress: one bar segment per tier, each filling between the previous target and its own. */
function LadderBar({ ladder, active }) {
  return (
    <div>
      <div className="flex gap-1">
        {ladder.map((t, i) => {
          const prev = i ? ladder[i - 1].target : 0;
          const pct = Math.max(0, Math.min(1, (active - prev) / (t.target - prev)));
          return (
            <div key={t.target} className="flex-1 h-2 rounded-full bg-emerald-950 overflow-hidden">
              <div className={`h-full rounded-full transition-all duration-500 ${t.claimed ? 'bg-emerald-500' : t.ready ? 'bg-amber-400' : 'bg-gradient-to-r from-emerald-400 to-lime-300'}`}
                style={{ width: `${pct * 100}%` }} />
            </div>
          );
        })}
      </div>
      <div className="flex gap-1 mt-1.5">
        {ladder.map((t) => (
          <span key={t.target} className={`flex-1 text-center num text-[10px] font-bold ${active >= t.target ? 'text-lime-300' : 'text-emerald-200/50'}`}>{t.target}</span>
        ))}
      </div>
    </div>
  );
}

function InviteTab({ d, onClaim, claiming }) {
  const r = d.referral;
  const link = refLink(r.ref_code);
  const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(INVITE_TEXT)}`;
  const invite = () => {
    haptic('medium');
    const w = window.Telegram?.WebApp;
    w?.openTelegramLink ? w.openTelegramLink(shareUrl) : window.open(shareUrl, '_blank');
  };
  const next = r.ladder.find((t) => !t.claimed);

  return (
    <div className="space-y-3.5">
      {/* Invite hero */}
      <div className={`${DARK} p-5 space-y-4`}
        style={{ backgroundImage: 'radial-gradient(circle at 50% 0%, rgba(16,185,129,.22), transparent 62%)' }}>
        <div>
          <h2 className="font-display text-[22px] leading-tight font-extrabold !text-white">Invite friends,<br />earn HNR together</h2>
          <p className="text-[12px] text-emerald-200/70 mt-2">A friend becomes Active after they claim their first mining session.</p>
        </div>
        <button onClick={invite}
          className="w-full rounded-2xl py-4 flex items-center justify-center gap-2 text-[15px] font-extrabold bg-gradient-to-r from-emerald-400 to-lime-300 text-[#050A07] shadow-[0_0_28px_rgba(132,204,22,.35)] transition active:scale-95">
          <Send size={18} strokeWidth={2.4} />Invite via Telegram
        </button>
        <button onClick={() => { haptic('light'); copyText(link, 'Referral link copied'); }}
          className="w-full rounded-2xl py-3 flex items-center justify-center gap-2 text-[13px] font-bold bg-white/[0.05] border border-white/10 text-emerald-50 transition active:scale-95">
          <Copy size={15} />Copy link
        </button>
        <div className="grid grid-cols-3 divide-x divide-white/10 text-center pt-1">
          {[['Active', r.active], ['Pending', r.pending], ['Ladder earned', f(r.ladder_earned)]].map(([l, v]) => (
            <div key={l} className="px-1"><p className="num text-[18px] font-bold leading-none text-lime-300">{v}</p><p className="text-[10px] text-emerald-200/60 mt-1.5">{l}</p></div>
          ))}
        </div>
      </div>

      {/* $0.50 Launch Reward */}
      {r.launch_reward && (
        <div className={`${DARK} p-4 space-y-3`} style={{ backgroundImage: 'radial-gradient(circle at 100% 0%, rgba(250,204,21,.16), transparent 60%)' }}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">$0.50 Launch Reward</p>
              <p className="num text-[24px] font-black leading-none text-white mt-1">${Number(r.launch_reward.total_usdt || 0).toFixed(2)}</p>
            </div>
            <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-300/35 text-amber-300 shrink-0">
              Unlocks at Launch
            </span>
          </div>
          <p className="text-[11.5px] text-emerald-200/75 leading-relaxed">
            Earn <span className="font-bold text-lime-300">$0.50</span> for every invited friend who reaches <span className="font-bold text-white">50,000+ HNR</span> in mining.
          </p>
          <div className="flex items-center justify-between text-[11px] pt-1 border-t border-white/10">
            <span className="text-emerald-200/60">Qualified friends (50k+ HNR)</span>
            <span className="num font-bold text-lime-300">{r.launch_reward.qualified} / {r.launch_reward.friends.length}</span>
          </div>
          {r.launch_reward.friends.length > 0 && (
            <div className="space-y-2 pt-1">
              {r.launch_reward.friends.slice(0, 8).map((fr, i) => {
                const pct = Math.min(100, Math.round((fr.points / 50000) * 100));
                return (
                  <div key={i} className="rounded-xl bg-white/[0.03] border border-white/10 px-3 py-2 space-y-1.5">
                    <div className="flex items-center justify-between text-[11.5px]">
                      <span className="font-semibold truncate pr-2">{fr.name}</span>
                      {fr.qualified ? (
                        <span className="num font-bold text-lime-300 shrink-0">+$0.50 ✅</span>
                      ) : (
                        <span className="num text-[10.5px] text-emerald-200/70 shrink-0">{f(fr.points)} / 50,000 HNR</span>
                      )}
                    </div>
                    <div className="h-1.5 rounded-full bg-emerald-950 overflow-hidden">
                      <div className={`h-full rounded-full ${fr.qualified ? 'bg-lime-300' : 'bg-gradient-to-r from-emerald-400 to-amber-300'}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Milestone ladder */}
      <div className={`${DARK} p-4 space-y-4`}>
        <div className="flex items-center justify-between">
          <p className="text-[14px] font-bold flex items-center gap-1.5"><Trophy size={15} className="text-amber-400" />Milestone ladder</p>
          <span className="num text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-lime-300">{r.active} active</span>
        </div>
        <LadderBar ladder={r.ladder} active={r.active} />
        {next && !next.ready && (
          <p className="text-[11.5px] text-emerald-200/70">{next.target - r.active} more active {next.target - r.active === 1 ? 'friend' : 'friends'} to unlock <span className="font-bold text-lime-300">+{f(next.reward)} HNR</span></p>
        )}
        <div className="space-y-2">
          {r.ladder.map((t) => (
            <div key={t.target} className={`rounded-2xl border px-3.5 py-3 flex items-center gap-3 ${t.ready ? 'bg-amber-400/10 border-amber-300/50' : t.claimed ? 'bg-emerald-500/10 border-emerald-400/30' : 'bg-white/[0.03] border-white/10'}`}>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-bold">{t.target} active {t.target === 1 ? 'friend' : 'friends'}</p>
                <p className="num text-[11.5px] text-lime-300 font-semibold mt-0.5">+{f(t.reward)} HNR</p>
              </div>
              {t.claimed ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300"><CheckCircle2 size={14} />Claimed</span>
              ) : t.ready ? (
                <button disabled={claiming === t.target} onClick={() => onClaim(t)}
                  className="px-3.5 py-2 rounded-xl text-[12px] font-extrabold bg-gradient-to-r from-amber-400 to-lime-300 text-[#050A07] transition active:scale-95 disabled:opacity-60">
                  {claiming === t.target ? 'Claiming…' : 'Claim Milestone'}
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 num text-[11px] font-bold text-emerald-200/50"><Lock size={12} />{Math.min(r.active, t.target)}/{t.target}</span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Friends */}
      <div className={`${DARK} overflow-hidden`}>
        <div className="px-4 pt-4 pb-2 flex items-center justify-between">
          <p className="text-[14px] font-bold flex items-center gap-1.5"><Users size={15} className="text-lime-300" />Your friends</p>
          <span className="num text-[11px] text-emerald-200/60">{r.total} invited</span>
        </div>
        {r.friends.length === 0 ? (
          <div className="px-4 pb-6 pt-2 text-center space-y-3">
            <Gift size={26} className="mx-auto text-emerald-400/60" />
            <p className="text-[12.5px] text-emerald-200/70">No friends yet. Tap “Invite via Telegram” to send your first invite.</p>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {r.friends.map((fr, i) => (
              <div key={i} className="px-4 py-3 flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-400/20 text-lime-300 grid place-items-center font-bold text-sm">{(fr.name || 'F')[0].toUpperCase()}</span>
                <span className="flex-1 text-[13px] font-medium truncate">{fr.name}</span>
                <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${fr.active ? 'bg-emerald-500/15 border-emerald-400/40 text-lime-300' : 'bg-amber-400/10 border-amber-300/30 text-amber-300'}`}>
                  {fr.active ? 'Active ✅' : 'Pending ⏳'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ReferralHub() {
  const [seg, setSeg] = useState('invite');
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  const [claiming, setClaiming] = useState(null);
  const { triggerRewardedAd, AdModal } = useAds();

  const load = useCallback(async () => {
    setErr(null);
    try { setD(await hubCall('get_mining_state', { include_referrals: true })); }
    catch (e) { setErr(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const claim = (t) => {
    if (claiming) return;
    haptic('medium');
    triggerRewardedAd('claim', async () => { // same ad gate the classic ladder uses
      setClaiming(t.target);
      try {
        const j = await hubCall('claim_ref_milestone', { milestone: t.target });
        setD(j);
        celebrate({ title: 'Milestone claimed', value: '+' + f(t.reward) + ' HNR', sub: `${t.target} active ${t.target === 1 ? 'friend' : 'friends'}` });
      } catch (e) { toast(e.status === 409 ? 'warn' : 'error', 'Cannot claim', e.message); await load(); }
      finally { setClaiming(null); }
    });
  };

  return (
    <div className="p-4 space-y-3.5">
      {AdModal}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-100">
        {[['invite', 'Invite & Earn'], ['all', 'All rewards']].map(([k, l]) => (
          <button key={k} onClick={() => setSeg(k)}
            className={`py-2 rounded-xl text-[12px] font-bold transition active:scale-95 ${seg === k ? 'bg-white text-ink shadow-sm' : 'text-slate-500'}`}>{l}</button>
        ))}
      </div>

      {seg === 'all' ? <Refer /> : d?.referral ? (
        <InviteTab d={d} onClaim={claim} claiming={claiming} />
      ) : err ? (
        <div className={`${DARK} p-6 text-center space-y-3`}>
          <p className="text-sm font-semibold">Couldn't load your invites</p>
          <p className="text-[12px] text-emerald-200/70">{err}</p>
          <div className="flex gap-2 justify-center">
            <button onClick={load} className="px-4 py-2 rounded-xl bg-emerald-500 text-[#050A07] text-[12px] font-bold inline-flex items-center gap-1.5 active:scale-95 transition"><RefreshCw size={13} />Retry</button>
            <button onClick={() => setSeg('all')} className="px-4 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-[12px] font-bold active:scale-95 transition">Open All rewards</button>
          </div>
        </div>
      ) : (
        <div className="space-y-3.5"><Sk c="h-72" /><Sk c="h-80" /><Sk c="h-40" /></div>
      )}
    </div>
  );
}
