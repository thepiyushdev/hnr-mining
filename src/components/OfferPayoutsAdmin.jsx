import { useEffect, useState, useCallback } from 'react';
import { Wallet, Copy, CheckCircle2, XCircle, Clock, RefreshCw, Save, Plus, TrendingUp, Gem, X } from 'lucide-react';
import { Pill, f, toast, copyText, ask } from './ui.jsx';

function parseScreenshots(raw) {
  if (!raw) return [];
  const s = String(raw).trim();
  if (s.startsWith('[')) {
    try {
      const arr = JSON.parse(s);
      if (Array.isArray(arr)) return arr.filter((x) => typeof x === 'string' && x.startsWith('data:image/'));
    } catch {}
  }
  if (s.startsWith('data:image/')) return [s];
  return [];
}

export default function OfferPayoutsAdmin({ pw }) {
  const [data, setData] = useState(null);
  const [view, setView] = useState('payouts');
  const [filter, setFilter] = useState('pending');
  const [surveyUrl, setSurveyUrl] = useState('');
  const [adjTg, setAdjTg] = useState('');
  const [adjAmt, setAdjAmt] = useState('2000');
  const [busyId, setBusyId] = useState(null);
  const [zoom, setZoom] = useState(null);

  const load = useCallback(async () => {
    const r = await fetch('/api/offer-hub', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'admin_list', pw }),
    });
    const j = await r.json();
    if (j?.ok) {
      setData(j);
      setSurveyUrl(j.config?.survey_url || '');
    } else {
      toast('error', 'Failed', j?.error || 'Could not load');
    }
  }, [pw]);

  useEffect(() => { load(); }, [load]);

  const decide = async (wid, approve, extra = {}) => {
    setBusyId(`w_${wid}`);
    const r = await fetch('/api/offer-hub', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'admin_decide', pw, wid, approve, ...extra }),
    });
    const j = await r.json();
    setBusyId(null);
    if (!j?.ok) return toast('error', 'Error', j?.error || 'Failed');
    toast('success', approve ? 'Marked Paid!' : 'Rejected & Refunded');
    load();
  };

  const decideMega = async (sid, approve, note = '') => {
    setBusyId(`m_${sid}`);
    const r = await fetch('/api/offer-hub', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'admin_mega_decide', pw, sid, approve, note }),
    });
    const j = await r.json();
    setBusyId(null);
    if (!j?.ok) return toast('error', 'Error', j?.error || 'Failed');
    if (approve) toast('success', `Approved +${j.reward || 60} Cash HNR!`);
    else if (j.revoked) toast('success', `Revoked & Deducted -${j.deducted} Cash HNR`, `New balance: ${f(j.offer_points)} HNR`);
    else toast('success', 'Rejected');
    load();
  };

  const saveSurvey = async () => {
    const r = await fetch('/api/offer-hub', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'admin_set_survey', pw, survey_url: surveyUrl }),
    });
    const j = await r.json();
    if (j?.ok) toast('success', 'Survey URL Saved!');
    else toast('error', 'Error', j?.error);
  };

  const adjustUser = async () => {
    const r = await fetch('/api/offer-hub', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'admin_adjust', pw, telegram_id: Number(adjTg), amount: Number(adjAmt) }),
    });
    const j = await r.json();
    if (j?.ok) {
      toast('success', 'Cash HNR Updated', `New balance: ${f(j.offer_points)} HNR`);
      load();
    } else toast('error', 'Error', j?.error || 'Failed');
  };

  if (!data) return <p className="text-sm text-slate-400">Loading Offer Payouts…</p>;

  const all = data.withdrawals || [];
  const megaAll = data.mega_submissions || [];
  const pendingMega = megaAll.filter((x) => x.status === 'pending');
  const pending = all.filter((x) => x.status === 'pending');
  const paid = all.filter((x) => x.status === 'approved');
  const pendingUsdt = pending.reduce((s, x) => s + Number(x.usdt_amount || 0), 0);
  const paidUsdt = paid.reduce((s, x) => s + Number(x.usdt_amount || 0), 0);
  const list = filter === 'all' ? all : all.filter((x) => x.status === filter);
  const megaList = filter === 'all' ? megaAll : megaAll.filter((x) => x.status === filter);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="card p-3.5"><p className="lbl">Pending Payouts</p><p className="num text-2xl font-extrabold text-amber-600 mt-1">{pending.length}</p></div>
        <div className="card p-3.5"><p className="lbl">Pending Mega Proofs</p><p className="num text-2xl font-extrabold text-emerald-600 mt-1">{pendingMega.length}</p></div>
        <div className="card p-3.5"><p className="lbl">Pending Value</p><p className="num text-2xl font-extrabold text-ink mt-1">${pendingUsdt.toFixed(2)}</p></div>
        <div className="card p-3.5"><p className="lbl">Total Paid</p><p className="num text-2xl font-extrabold text-violet-600 mt-1 flex items-center gap-1"><TrendingUp size={16} />${paidUsdt.toFixed(2)}</p></div>
      </div>

      {/* View Switcher */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex gap-2">
          <button onClick={() => setView('payouts')} className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border ${view === 'payouts' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'}`}>
            Payout Requests ({pending.length})
          </button>
          <button onClick={() => setView('mega')} className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border flex items-center gap-1.5 ${view === 'mega' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-600 border-slate-200'}`}>
            <Gem size={13} /> Mega Proofs ({pendingMega.length})
          </button>
        </div>
        <button onClick={load} className="btn-soft !text-xs"><RefreshCw size={13} />Refresh</button>
      </div>

      <div className="flex gap-1.5">
        {['pending', 'approved', 'rejected', 'all'].map((k) => (
          <button key={k} onClick={() => setFilter(k)} className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize border ${filter === k ? 'bg-violet-600 text-white border-violet-600' : 'bg-white text-slate-600 border-slate-200'}`}>{k}</button>
        ))}
      </div>

      {view === 'mega' ? (
        <div className="space-y-3">
          {megaList.length === 0 && <div className="card p-6 text-center text-xs text-slate-400">No {filter} mega offer proofs.</div>}
          {megaList.map((m) => {
            const imgs = parseScreenshots(m.screenshot_data);
            const reward = Number(m.reward_hnr || 60);
            return (
              <div key={m.id} className="card p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <span className="font-extrabold text-sm text-ink">@{m.username || m.first_name || 'User'}</span>
                    <span className="num text-slate-400 ml-2">
                      ID: {m.telegram_id} · {m.gems_used} Gems · +{reward} HNR (${(reward / 2000).toFixed(2)}) · {imgs.length} Proof{imgs.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <Pill c={m.status === 'approved' ? 'green' : m.status === 'rejected' ? 'rose' : 'amber'}>{m.status}</Pill>
                </div>

                {imgs.length > 0 && (
                  <div className={`grid gap-2 ${imgs.length === 1 ? 'grid-cols-1' : 'grid-cols-3'}`}>
                    {imgs.map((src, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setZoom({ src, label: `Task #${i + 1} Proof · @${m.username || m.first_name || m.telegram_id}` })}
                        className="group relative rounded-xl overflow-hidden border border-slate-200 bg-slate-950 text-left"
                      >
                        <span className="absolute top-1.5 left-1.5 z-10 px-1.5 py-0.5 rounded-md bg-black/75 text-[10px] font-bold text-white">
                          Task #{i + 1}
                        </span>
                        <img
                          src={src}
                          alt={`Task ${i + 1} proof`}
                          className={`w-full object-contain ${imgs.length === 1 ? 'max-h-72' : 'h-40'}`}
                        />
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-[10px] text-slate-400">
                    {new Date(m.created_at).toLocaleString()}{m.note ? ` · Note: ${m.note}` : ''}
                  </span>
                  {m.status === 'pending' && (
                    <div className="flex gap-1.5">
                      <button disabled={busyId === `m_${m.id}`} onClick={() => decideMega(m.id, true)} className="btn-em">
                        Approve (+{reward} HNR)
                      </button>
                      <button disabled={busyId === `m_${m.id}`} onClick={() => ask({ title: 'Reject proof? (optional reason)', input: true, onOk: (n) => decideMega(m.id, false, n) })} className="btn-danger">
                        Reject
                      </button>
                    </div>
                  )}
                  {m.status === 'approved' && (
                    <button
                      disabled={busyId === `m_${m.id}`}
                      onClick={() => ask({
                        title: `Revoke approval & deduct -${reward} Cash HNR? (optional reason)`,
                        input: true,
                        onOk: (n) => decideMega(m.id, false, n),
                      })}
                      className="btn-danger"
                    >
                      Reject &amp; Deduct (-{reward} HNR)
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2.5">
          {list.length === 0 && <div className="card p-6 text-center text-xs text-slate-400">No {filter} withdrawals.</div>}
          {list.map((w) => {
            const isInr = String(w.wallet || '').startsWith('[UPI]') || String(w.wallet || '').startsWith('[REDEEM]');
            return (
              <div key={w.id} className="card p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <span className="font-extrabold text-sm text-ink">@{w.username || w.first_name || 'User'}</span>
                    <span className="num text-slate-400 ml-2">ID: {w.telegram_id}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="num font-extrabold text-sm text-emerald-700">
                      {isInr ? `₹${Math.round((w.hnr_amount / 2000) * 100)} INR` : `$${Number(w.usdt_amount).toFixed(2)} USDT`}
                    </span>
                    <span className="num text-slate-500">({f(w.hnr_amount)} HNR)</span>
                    <Pill c={w.status === 'approved' ? 'green' : w.status === 'rejected' ? 'rose' : 'amber'}>
                      {w.status === 'approved' ? <><CheckCircle2 size={11} />Paid</> : w.status === 'rejected' ? <><XCircle size={11} />Rejected</> : <><Clock size={11} />Pending</>}
                    </Pill>
                  </div>
                </div>
                <div className="inset p-2.5 flex items-center gap-2">
                  <Wallet size={13} className="text-emerald-600 shrink-0" />
                  <span className="num text-[11px] break-all flex-1 text-slate-700">{w.wallet}</span>
                  <button onClick={() => copyText(w.wallet, 'Copied')} className="btn-soft !p-1.5"><Copy size={13} /></button>
                </div>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[10px] text-slate-400">{new Date(w.created_at).toLocaleString()}{w.tx_hash ? ` · Ref: ${w.tx_hash}` : ''}</span>
                  {w.status === 'pending' && (
                    <div className="flex gap-1.5">
                      <button disabled={busyId === `w_${w.id}`} onClick={() => ask({ title: 'Mark Paid (optional Tx hash / Redeem code)', input: true, onOk: (tx) => decide(w.id, true, { tx_hash: tx }) })} className="btn-em">Approve / Paid</button>
                      <button disabled={busyId === `w_${w.id}`} onClick={() => ask({ title: 'Reject & refund Cash HNR? (optional reason)', input: true, onOk: (note) => decide(w.id, false, { note }) })} className="btn-danger">Reject + Refund</button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-3 pt-2">
        <div className="card p-4 space-y-2.5">
          <p className="font-extrabold text-sm">Surveys Wall URL</p>
          <input className="input text-xs" placeholder="https://..." value={surveyUrl} onChange={(e) => setSurveyUrl(e.target.value)} />
          <button onClick={saveSurvey} className="btn-primary !text-xs"><Save size={13} />Save Survey Link</button>
        </div>
        <div className="card p-4 space-y-2.5">
          <p className="font-extrabold text-sm">Adjust User Cash HNR</p>
          <div className="grid grid-cols-2 gap-2">
            <input className="input num text-xs" placeholder="Telegram ID" value={adjTg} onChange={(e) => setAdjTg(e.target.value)} />
            <input className="input num text-xs" placeholder="± HNR" value={adjAmt} onChange={(e) => setAdjAmt(e.target.value)} />
          </div>
          <button onClick={adjustUser} className="btn-violet !text-xs"><Plus size={13} />Update Cash HNR</button>
        </div>
      </div>

      {/* Fullscreen Screenshot Lightbox */}
      {zoom && (
        <div onClick={() => setZoom(null)} className="fixed inset-0 z-50 bg-black/85 p-4 flex flex-col items-center justify-center gap-3">
          <div className="w-full max-w-lg flex items-center justify-between text-white text-xs font-bold" onClick={(e) => e.stopPropagation()}>
            <span>{zoom.label}</span>
            <button onClick={() => setZoom(null)} className="p-1.5 rounded-lg bg-white/15"><X size={16} /></button>
          </div>
          <img
            src={zoom.src}
            alt={zoom.label}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] max-w-full object-contain rounded-xl border border-white/20 bg-black"
          />
        </div>
      )}
    </div>
  );
}
