import { useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  PenTool, Video, UserCheck, Copy, Check, ExternalLink, X,
  Clock, CheckCircle2, XCircle, Sparkles, AlertTriangle, ShieldAlert
} from 'lucide-react';
import { openLink } from '../lib/tg';
import { toast } from './ui.jsx';

const FOUNDER_INFO = {
  name: 'Pintu Ray',
  role: 'Indie Developer & Founder',
  bio: 'Pintu Ray is an independent developer and founder building AI & Web3 products, including HanuraCoin (@HNRCOIN_bot — a Telegram mining & CashMode rewards mini-app) and ClauseRadar (clauseradar.online — an AI-powered contract review & risk-analysis platform for freelancers and creators).',
  links: [
    { label: 'Instagram', value: 'https://instagram.com/pintu_rajput0777', short: '@pintu_rajput0777' },
    { label: 'LinkedIn', value: 'https://www.linkedin.com/in/pintu-ray-771428265', short: 'in/pintu-ray-771428265' },
    { label: 'ClauseRadar', value: 'https://clauseradar.online', short: 'clauseradar.online' },
    { label: 'GitHub', value: 'https://github.com/thepiyushdev', short: 'github.com/thepiyushdev' },
    { label: 'HanuraCoin Bot', value: 'https://t.me/HNRCOIN_bot', short: '@HNRCOIN_bot' },
  ],
};

const CREATOR_TASKS = [
  {
    id: 'founder_article',
    title: 'Write Article / Blog on Pintu Ray',
    subtitle: 'Medium, LinkedIn, Hashnode, Dev.to or Blog • Repeatable',
    reward: 5000,
    badge: 'ARTICLE',
    icon: PenTool,
    accent: 'from-emerald-500 to-teal-600',
    platforms: ['Medium', 'LinkedIn', 'Hashnode', 'Dev.to', 'Blogspot', 'Personal Blog', 'Other'],
    placeholder: 'https://medium.com/@yourname/pintu-ray-developer-...',
    rules: [
      'Write an original article (300+ words) introducing Pintu Ray as an indie developer & founder of HanuraCoin and ClauseRadar.',
      'Include at least 2 official links from the Founder Brief below (ClauseRadar, LinkedIn, Instagram, or @HNRCOIN_bot).',
      'You can submit multiple unique articles across platforms (duplicate links or copy-paste spam will be rejected).',
      'Article must stay live for at least 90 days — deleting early revokes the 5,000 HNR reward.',
    ],
  },
  {
    id: 'hnr_video',
    title: 'HanuraCoin Video (1,000+ Views)',
    subtitle: 'AI or Real Video • Unlimited Submissions',
    reward: 10000,
    badge: '1K VIEWS',
    icon: Video,
    accent: 'from-amber-500 to-orange-600',
    platforms: ['YouTube Shorts', 'YouTube Video', 'Instagram Reels', 'TikTok', 'X (Twitter)', 'Other'],
    placeholder: 'https://youtube.com/shorts/... or https://instagram.com/reel/...',
    rules: [
      'Create any video (AI-generated, faceless, screen recording, or facecam) showcasing HanuraCoin mining & CashMode.',
      'Submit the link once your video reaches 1,000+ real organic views (fake/bot views are rejected).',
      'Add @HNRCOIN_bot (or your referral link) + your Telegram username in the description or pinned comment for ownership verification.',
      'Unlimited unique videos allowed — keep the video live for at least 90 days.',
    ],
  },
  {
    id: 'founder_video',
    title: 'Founder Video: Pintu Ray (1,000+ Views)',
    subtitle: 'AI or Real Video on Founder & Projects • Unlimited',
    reward: 10000,
    badge: 'FOUNDER',
    icon: UserCheck,
    accent: 'from-sky-500 to-indigo-600',
    platforms: ['YouTube Shorts', 'YouTube Video', 'Instagram Reels', 'TikTok', 'X (Twitter)', 'Other'],
    placeholder: 'https://instagram.com/reel/... or https://youtube.com/shorts/...',
    rules: [
      'Create a video (AI or real) about Pintu Ray — his indie developer journey, HanuraCoin, and ClauseRadar.',
      'Submit once the video reaches 1,000+ real organic views.',
      'Tag @pintu_rajput0777 (on Instagram) or add official links + your Telegram username in the description/pinned comment.',
      'Unlimited unique videos allowed — keep the video live for at least 90 days.',
    ],
  },
];

const STATUS_STYLE = {
  pending: { cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30', icon: Clock, label: 'Pending Review' },
  approved: { cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30', icon: CheckCircle2, label: 'Approved' },
  rejected: { cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30', icon: XCircle, label: 'Rejected' },
  revoked: { cls: 'bg-red-500/15 text-red-300 border-red-500/30', icon: ShieldAlert, label: 'Revoked' },
};

export default function CreatorTasks({ onDone }) {
  const [selected, setSelected] = useState(null);
  const [platform, setPlatform] = useState('');
  const [postUrl, setPostUrl] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [subs, setSubs] = useState([]);
  const [copiedKey, setCopiedKey] = useState('');

  const initData = window.Telegram?.WebApp?.initData || '';

  const loadSubs = useCallback(async () => {
    if (!initData) return;
    try {
      const r = await fetch('/api/offer-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'creator_list', initData }),
      });
      const j = await r.json();
      if (j.ok && Array.isArray(j.submissions)) setSubs(j.submissions);
    } catch {}
  }, [initData]);

  useEffect(() => { loadSubs(); }, [loadSubs]);

  const openTask = (t) => {
    setSelected(t);
    setPlatform(t.platforms[0]);
    setPostUrl('');
    setNote('');
  };

  const copyText = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopiedKey(key);
    toast('success', 'Copied', key === 'bio' ? 'Founder bio copied' : `${key} link copied`);
    setTimeout(() => setCopiedKey(''), 1800);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selected) return;
    const cleanUrl = postUrl.trim();
    if (!/^https?:\/\/.+\..+/i.test(cleanUrl)) {
      toast('error', 'Invalid link', 'Please enter a valid https:// article or video URL');
      return;
    }
    setSubmitting(true);
    try {
      const r = await fetch('/api/offer-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'creator_submit',
          initData,
          task_type: selected.id,
          platform: platform || selected.platforms[0],
          post_url: cleanUrl,
          note: note.trim(),
        }),
      });
      const j = await r.json();
      if (!j.ok) {
        toast('error', 'Submission failed', j.error || 'Could not submit link');
      } else {
        toast('success', 'Submitted for review', `Admin will verify and credit +${selected.reward.toLocaleString()} HNR`);
        setSelected(null);
        loadSubs();
        onDone && onDone();
      }
    } catch (err) {
      toast('error', 'Network error', err.message || 'Try again');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl p-4 bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 border border-emerald-500/30 text-white space-y-3 shadow-lg">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-[10px] font-bold text-emerald-300 tracking-wide">
            <Sparkles size={11} /> CREATOR BOUNTIES
          </div>
          <h3 className="text-base font-extrabold mt-1 leading-tight">Earn 5,000 – 10,000 HNR</h3>
          <p className="text-[11px] text-emerald-100/70">Write blogs or make videos • Repeatable tasks • Admin verified</p>
        </div>
      </div>

      <div className="space-y-2.5">
        {CREATOR_TASKS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => openTask(t)}
              className="w-full text-left rounded-xl p-3 bg-white/5 hover:bg-white/10 active:scale-[0.99] transition border border-white/10 flex items-center gap-3"
            >
              <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${t.accent} flex items-center justify-center shrink-0 shadow`}>
                <Icon size={18} className="text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[13px] font-bold text-white leading-tight">{t.title}</span>
                </div>
                <p className="text-[11px] text-slate-300/80 truncate mt-0.5">{t.subtitle}</p>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xs font-extrabold text-emerald-300">+{t.reward.toLocaleString()}</div>
                <div className="text-[10px] font-semibold text-emerald-200/70">HNR →</div>
              </div>
            </button>
          );
        })}
      </div>

      {subs.length > 0 && (
        <div className="pt-2 border-t border-white/10 space-y-2">
          <p className="text-[11px] font-bold text-emerald-200/80 uppercase tracking-wider">
            Your Submissions ({subs.length})
          </p>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
            {subs.map((s) => {
              const st = STATUS_STYLE[s.status] || STATUS_STYLE.pending;
              const StIcon = st.icon;
              const taskMeta = CREATOR_TASKS.find((x) => x.id === s.task_type);
              return (
                <div key={s.id} className="rounded-xl p-2.5 bg-black/30 border border-white/10 text-[11px] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white truncate">
                      {taskMeta ? taskMeta.title : s.task_type} ({s.platform})
                    </span>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold shrink-0 ${st.cls}`}>
                      <StIcon size={10} /> {st.label}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-slate-300/80">
                    <span className="truncate">{s.post_url}</span>
                    <span className="font-bold text-emerald-300 shrink-0">+{Number(s.reward_hnr).toLocaleString()} HNR</span>
                  </div>
                  {s.admin_note && (
                    <p className="text-[10px] text-amber-200/90 bg-amber-500/10 rounded px-2 py-1">
                      Note: {s.admin_note}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {selected && typeof document !== 'undefined' && createPortal(
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setSelected(null); }}
          className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3"
        >
          <div className="w-full max-w-md max-h-[82dvh] overflow-y-auto overscroll-contain rounded-2xl bg-slate-950 border border-emerald-500/30 text-white p-4 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-block px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold">
                  +{selected.reward.toLocaleString()} HNR REWARD
                </span>
                <h4 className="text-base font-extrabold mt-1">{selected.title}</h4>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200"
              >
                <X size={16} />
              </button>
            </div>

            {/* Rules */}
            <div className="rounded-xl p-3 bg-white/5 border border-white/10 space-y-1.5">
              <p className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
                <AlertTriangle size={13} /> Task Rules (Read Carefully)
              </p>
              <ul className="space-y-1 text-[11px] text-slate-200/90 list-disc pl-4">
                {selected.rules.map((r, idx) => <li key={idx}>{r}</li>)}
              </ul>
            </div>

            {/* Founder Brief & Official Links */}
            <div className="rounded-xl p-3 bg-emerald-950/60 border border-emerald-500/30 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-emerald-300">Founder Brief: {FOUNDER_INFO.name}</p>
                  <p className="text-[10px] text-emerald-100/70">{FOUNDER_INFO.role}</p>
                </div>
                <button
                  type="button"
                  onClick={() => copyText('bio', FOUNDER_INFO.bio)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-[10px] font-bold text-emerald-200"
                >
                  {copiedKey === 'bio' ? <Check size={11} /> : <Copy size={11} />} Copy Bio
                </button>
              </div>
              <p className="text-[11px] text-slate-200/90 leading-relaxed">{FOUNDER_INFO.bio}</p>
              <div className="space-y-1.5 pt-1">
                <p className="text-[10px] font-bold text-emerald-300/80 uppercase">Official Links (Tap to Copy)</p>
                <div className="grid grid-cols-1 gap-1.5">
                  {FOUNDER_INFO.links.map((lk) => (
                    <div key={lk.label} className="flex items-center justify-between gap-2 rounded-lg bg-black/35 px-2.5 py-1.5 border border-white/10">
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold text-emerald-300">{lk.label}: </span>
                        <span className="text-[11px] text-slate-200 truncate">{lk.short}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => copyText(lk.label, lk.value)}
                          className="p-1 rounded bg-white/10 hover:bg-white/20 text-emerald-200"
                          title="Copy link"
                        >
                          {copiedKey === lk.label ? <Check size={12} /> : <Copy size={12} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => (openLink ? openLink(lk.value) : window.open(lk.value, '_blank'))}
                          className="p-1 rounded bg-white/10 hover:bg-white/20 text-slate-200"
                          title="Open link"
                        >
                          <ExternalLink size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Submission Form */}
            <form onSubmit={handleSubmit} className="space-y-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Platform</label>
                <select
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                  className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
                >
                  {selected.platforms.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Published Post / Video URL *</label>
                <input
                  type="url"
                  required
                  value={postUrl}
                  onChange={(e) => setPostUrl(e.target.value)}
                  placeholder={selected.placeholder}
                  className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Note (Optional — channel name, view count, etc.)
                </label>
                <input
                  type="text"
                  maxLength={240}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. 1,450 views on YouTube Shorts, @myhandle in pinned comment"
                  className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:opacity-50 font-extrabold text-xs text-slate-950 shadow-lg"
              >
                {submitting ? 'Submitting...' : `Submit Link for +${selected.reward.toLocaleString()} HNR`}
              </button>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
