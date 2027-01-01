import { useEffect, useState, useCallback } from 'react';
import { Check, CheckCircle2, Copy, Download, ShieldCheck, Zap, Loader2 } from 'lucide-react';
import { openLink } from '../lib/tg';
import { Pill, toast } from './ui.jsx';

const ITEMS = [
  {
    key: 'dp',
    title: 'Set HanuraCoin Profile DP',
    desc: 'Keep official HanuraCoin DP on your Telegram profile to claim daily.',
    reward: 500,
    icon: '/ui/icon_dp_task.webp',
    actionLabel: 'Save DP',
  },
  {
    key: 'name',
    title: 'Add "HanuraCoin" in Last Name',
    desc: 'Add HanuraCoin to your Telegram Last Name & keep it active.',
    reward: 300,
    icon: '/ui/icon_name_task.webp',
    actionLabel: 'Copy Name',
  },
  {
    key: 'bio',
    title: 'Add Referral Link in Bio',
    desc: 'Put your personal HanuraCoin referral link in your Telegram Bio.',
    reward: 500,
    icon: '/ui/icon_bio_task.webp',
    actionLabel: 'Copy Link',
  },
];

export default function ProfileTasks({ onDone }) {
  const [claimed, setClaimed] = useState({ dp: false, name: false, bio: false });
  const [refLink, setRefLink] = useState('');
  const [busy, setBusy] = useState(null);

  const callHub = useCallback(async (payload) => {
    const initData = window.Telegram?.WebApp?.initData || '';
    const r = await fetch('/api/offer-hub', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData, ...payload }),
    });
    return r.json();
  }, []);

  const load = useCallback(async () => {
    try {
      const j = await callHub({ action: 'profile_tasks_status' });
      if (j?.ok) {
        setClaimed(j.claimed || { dp: false, name: false, bio: false });
        if (j.ref_link) setRefLink(j.ref_link);
      }
    } catch {}
  }, [callHub]);

  useEffect(() => { load(); }, [load]);

  const doHelper = async (key) => {
    if (key === 'dp') {
      const url = `${window.location.origin}/ui/hanura_dp.png`;
      openLink(url);
      toast('success', 'Official DP Opened', 'Save the image & set it as your Telegram DP');
      return;
    }
    const text = key === 'name' ? 'HanuraCoin' : refLink;
    if (!text) return toast('warn', 'Loading link…', 'Try again in a second');
    try {
      await navigator.clipboard.writeText(text);
      toast('success', 'Copied!', key === 'name' ? 'Paste "HanuraCoin" in your Last Name' : 'Paste your referral link in Telegram Bio');
    } catch {
      toast('warn', 'Copy manually', text);
    }
  };

  const claim = async (item) => {
    if (busy || claimed[item.key]) return;
    setBusy(item.key);
    try {
      const j = await callHub({ action: 'claim_profile_task', task_key: item.key });
      if (!j?.ok) {
        toast('warn', 'Verification Failed', j?.error || 'Keep it active on your Telegram profile to claim.');
      } else {
        setClaimed((c) => ({ ...c, [item.key]: true }));
        toast('success', 'Verified & Claimed!', `+${item.reward} HNR added to your balance`);
        onDone?.();
      }
    } catch {
      toast('error', 'Network Error', 'Could not verify right now. Try again.');
    } finally {
      setBusy(null);
    }
  };

  const doneCount = Object.values(claimed).filter(Boolean).length;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between px-1">
        <h2 className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.11em] text-[#64748B]">
          <ShieldCheck size={14} className="text-[#0066EB]" /> Daily Profile Quests
        </h2>
        <span className="text-[10.5px] font-extrabold text-[#0066EB] num">
          {doneCount}/3 · +1,300 HNR/day
        </span>
      </div>

      <div className="space-y-2.5">
        {ITEMS.map((item) => {
          const isDone = !!claimed[item.key];
          const isBusy = busy === item.key;
          return (
            <div
              key={item.key}
              className={`duo-card p-3.5 transition ${isDone ? 'bg-[#F3F6FA]' : 'bg-white'}`}
            >
              <div className="flex items-center gap-3">
                <div className="relative w-12 h-12 shrink-0">
                  <span className="w-12 h-12 rounded-2xl overflow-hidden border border-[#E6ECF5] bg-white block">
                    <img
                      src={item.icon}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      className={`w-full h-full object-cover ${isDone ? 'opacity-65' : ''}`}
                    />
                  </span>
                  {isDone && (
                    <span className="duo-solid absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#0066EB] border-2 border-white grid place-items-center text-white">
                      <Check size={11} strokeWidth={3.2} />
                    </span>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <p className={`text-[13.5px] font-extrabold leading-tight ${isDone ? 'text-[#64748B]' : 'text-[#0F172A]'}`}>
                    {item.title}
                  </p>
                  <p className="text-[11px] font-bold text-[#64748B] mt-0.5 leading-snug">
                    {item.desc}
                  </p>
                  <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EEF6FF] border border-[#D6E8FF] text-[11px] font-extrabold num text-[#0066EB]">
                      <Zap size={10} /> +{item.reward} HNR
                    </span>
                    <span className="text-[10px] font-bold text-[#888888]">Daily · Live check</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 mt-3 pt-2.5 border-t border-[#F1F5F9]">
                <button
                  type="button"
                  onClick={() => doHelper(item.key)}
                  className="btn-soft flex-1 !py-2 !text-[11.5px]"
                >
                  {item.key === 'dp' ? <Download size={13} /> : <Copy size={13} />} {item.actionLabel}
                </button>

                {isDone ? (
                  <Pill c="green"><CheckCircle2 size={12} /> Claimed</Pill>
                ) : (
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => claim(item)}
                    className="btn-primary flex-1 !py-2 !text-[11.5px]"
                  >
                    {isBusy ? <><Loader2 size={13} className="animate-spin" /> Checking…</> : 'Verify & Claim'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
