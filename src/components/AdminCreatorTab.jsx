import { useEffect, useState, useCallback } from 'react';
import { ExternalLink, CheckCircle2, XCircle, RefreshCw, ShieldAlert } from 'lucide-react';
import { toast } from './ui.jsx';

const TASK_LABEL = {
  founder_article: 'Post / Article: HNRCOIN (1K)',
  hnr_video: 'Video: HanuraCoin 1K+ (10K)',
  founder_video: 'Video: Founder 1K+ (10K)',
};

const FILTERS = ['pending', 'approved', 'rejected', 'revoked', 'all'];

export default function AdminCreatorTab({ pw }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('pending');
  const [notes, setNotes] = useState({});
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/offer-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'admin_creator_list', pw }),
      });
      const j = await r.json();
      if (!j.ok) toast('error', 'Load failed', j.error || 'Could not load creator submissions');
      else setRows(j.submissions || []);
    } catch (e) {
      toast('error', 'Network error', e.message);
    } finally {
      setLoading(false);
    }
  }, [pw]);

  useEffect(() => { load(); }, [load]);

  const decide = async (id, decision) => {
    if (decision === 'revoke' && !window.confirm('Revoke this approval and deduct the HNR points from the user?')) return;
    setBusyId(id);
    try {
      const r = await fetch('/api/offer-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'admin_creator_decide',
          pw,
          id,
          decision,
          admin_note: (notes[id] || '').trim(),
        }),
      });
      const j = await r.json();
      if (!j.ok) {
        toast('error', 'Action failed', j.error || 'Could not update');
      } else {
        toast('success', `Marked ${decision}`, j.message || 'Updated successfully');
        load();
      }
    } catch (e) {
      toast('error', 'Network error', e.message);
    } finally {
      setBusyId(null);
    }
  };

  const counts = rows.reduce((acc, r) => {
    acc[r.status] = (acc[r.status] || 0) + 1;
    acc.all = (acc.all || 0) + 1;
    return acc;
  }, {});

  const visible = filter === 'all' ? rows : rows.filter((r) => r.status === filter);

  const daysSince = (iso) => {
    if (!iso) return 0;
    return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400000));
  };

  return (
    <div className="space-y-3">
      <div className="card p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((fKey) => (
            <button
              key={fKey}
              type="button"
              onClick={() => setFilter(fKey)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold capitalize border ${
                filter === fKey
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                  : 'text-slate-500 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {fKey} ({counts[fKey] || 0})
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border border-slate-200 text-slate-600 hover:bg-slate-50"
        >
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="card p-6 text-center text-xs text-slate-400">Loading creator submissions...</div>
      ) : visible.length === 0 ? (
        <div className="card p-6 text-center text-xs text-slate-400">No {filter} submissions.</div>
      ) : (
        <div className="space-y-2.5">
          {visible.map((s) => (
            <div key={s.id} className="card p-3.5 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-bold text-[11px]">
                    {TASK_LABEL[s.task_type] || s.task_type}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[11px]">
                    {s.platform}
                  </span>
                  <span className="font-extrabold text-emerald-700">+{Number(s.reward_hnr).toLocaleString()} HNR</span>
                </div>
                <span className="text-[11px] text-slate-400">
                  #{s.id} • {new Date(s.created_at).toLocaleString()}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                <span>
                  User: <b>{s.first_name || 'User'}</b> {s.username ? `(@${s.username})` : ''} • TG ID: <code className="bg-slate-100 px-1 rounded">{s.telegram_id}</code>
                </span>
                {s.status === 'approved' && (
                  <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 font-bold">
                    Live Check: Day {daysSince(s.reviewed_at || s.created_at)} / 90
                  </span>
                )}
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 p-2 flex items-center justify-between gap-2">
                <a
                  href={s.post_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sky-700 underline break-all font-medium"
                >
                  {s.post_url}
                </a>
                <a
                  href={s.post_url}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 text-white font-bold text-[11px]"
                >
                  Open <ExternalLink size={11} />
                </a>
              </div>

              {s.note && (
                <p className="text-[11px] text-slate-600 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                  <b>User note:</b> {s.note}
                </p>
              )}

              {s.admin_note && s.status !== 'pending' && (
                <p className="text-[11px] text-slate-500">
                  <b>Admin note:</b> {s.admin_note}
                </p>
              )}

              {s.status === 'pending' && (
                <div className="space-y-2 pt-1">
                  <input
                    type="text"
                    className="input !py-1.5 !text-xs"
                    placeholder="Optional admin note / rejection reason (sent to user via bot)"
                    value={notes[s.id] || ''}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [s.id]: e.target.value }))}
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyId === s.id}
                      onClick={() => decide(s.id, 'approve')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold disabled:opacity-50"
                    >
                      <CheckCircle2 size={13} /> Approve (+{Number(s.reward_hnr).toLocaleString()} HNR)
                    </button>
                    <button
                      type="button"
                      disabled={busyId === s.id}
                      onClick={() => decide(s.id, 'reject')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold disabled:opacity-50"
                    >
                      <XCircle size={13} /> Reject
                    </button>
                  </div>
                </div>
              )}

              {s.status === 'approved' && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="text"
                    className="input !py-1 !text-xs flex-1 min-w-[180px]"
                    placeholder="Reason if revoking (e.g. Post deleted before 90 days)"
                    value={notes[s.id] || ''}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [s.id]: e.target.value }))}
                  />
                  <button
                    type="button"
                    disabled={busyId === s.id}
                    onClick={() => decide(s.id, 'revoke')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold disabled:opacity-50"
                  >
                    <ShieldAlert size={12} /> Revoke (-{Number(s.reward_hnr).toLocaleString()} HNR)
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
