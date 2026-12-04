import { useEffect, useState, useCallback } from 'react';
import { Wallet, Copy, CheckCircle2, XCircle, Clock, RefreshCw, Save, Plus, TrendingUp } from 'lucide-react';
import { Pill, f, toast, copyText, ask } from './ui.jsx';

export default function OfferPayoutsAdmin({ pw }) {
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState('pending');
  const [surveyUrl, setSurveyUrl] = useState('');
  const [adjTg, setAdjTg] = useState('');
  const [adjAmt, setAdjAmt] = useState('2000');
  const [busyId, setBusyId] = useState(null);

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
    setBusyId(wid);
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
    } else {
      toast('error', 'Error', j?.error || 'Failed');
    }
  };

  if (!data) return <p className="text-sm text-slate-400">Loading Offer Payouts…</p>;

  const all = data.withdrawals || [];
  const pending = all.filter((x) => x.status === 'pending');
  const paid = all.filter((x) => x.status === 'approved');
  const pendingUsdt = pending.reduce((s, x) => s + Number(x.usdt_amount || 0), 0);
  const paidUsdt = paid.reduce((s, x) => s + Number(x.usdt_amount || 0), 0);
  const list = filter === 'all' ? all : all.filter((x) => x.status === filter);

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="card p-3.5">
          <p className="lbl">Pending Requests</p>
          <p className="num text-2xl font-extrabold text-amber-600 mt-1">{pending.length}</p>
        </div>
        <div className="card p-3.5">
          <p className="lbl">Pending USDT</p>
          <p className="num text-2xl font-extrabold text-ink mt-1">${pendingUsdt.toFixed(2)}</p>
        </div>
        <div className="card p-3.5">
          <p className="lbl">Total Paid USDT</p>
          <p className="num text-2xl font-extrabold text-emerald-600 mt-1">${paidUsdt.toFixed(2)}</p>
        </div>
        <div className="card p-3.5">
          <p className="lbl">Est. Gross Profit (50%)</p>
          <p className="num text-2xl font-extrabold text-violet-600 mt-1 flex items-center gap-1"><TrendingUp size={16} />${paidUsdt.toFixed(2)}</p>
        </div>
      </div>

      {/* Filter + Refresh */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex gap-1.5">
          {['pending', 'approved', 'rejected', 'all'].map((k) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize border ${
                filter === k ? 'bg-violet-600 text-white border-violet-600' : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              {k}
            </button>
          ))}
        </div>
        <button onClick={load} className="btn-soft !text-xs"><RefreshCw size={13} />Refresh</button>
      </div>

      {/* Payout List */}
      <div className="space-y-2.5">
        {list.length === 0 && <div className="card p-6 text-center text-xs text-slate-400">No {filter} offer withdrawals.</div>}
        {list.map((w) => (
          <div key={w.id} className="card p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <span className="font-extrabold text-sm text-ink">@{w.username || w.first_name || 'User'}</span>
                <span className="num text-slate-400 ml-2">ID: {w.telegram_id}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="num font-extrabold text-sm text-emerald-700">${Number(w.usdt_amount).toFixed(2)} USDT</span>
                <span className="num text-slate-500">({f(w.hnr_amount)} HNR)</span>
                <Pill c={w.status === 'approved' ? 'green' : w.status === 'rejected' ? 'rose' : 'amber'}>
                  {w.status === 'approved' ? <><CheckCircle2 size={11} />Paid</> : w.status === 'rejected' ? <><XCircle size={11} />Rejected</> : <><Clock size={11} />Pending</>}
                </Pill>
              </div>
            </div>

            <div className="inset p-2.5 flex items-center gap-2">
              <Wallet size={13} className="text-emerald-600 shrink-0" />
              <span className="num text-[11px] break-all flex-1 text-slate-700">{w.wallet}</span>
              <button onClick={() => copyText(w.wallet, 'BEP-20 address copied')} className="btn-soft !p-1.5"><Copy size={13} /></button>
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[10px] text-slate-400">{new Date(w.created_at).toLocaleString()}{w.tx_hash ? ` · Tx: ${w.tx_hash}` : ''}</span>
              {w.status === 'pending' && (
                <div className="flex gap-1.5">
                  <button
                    disabled={busyId === w.id}
                    onClick={() => ask({
                      title: `Mark $${Number(w.usdt_amount).toFixed(2)} USDT Paid (optional Tx hash)`,
                      input: true,
                      onOk: (tx) => decide(w.id, true, { tx_hash: tx }),
                    })}
                    className="btn-em"
                  >
                    Approve / Paid
                  </button>
                  <button
                    disabled={busyId === w.id}
                    onClick={() => ask({
                      title: 'Reject & refund Cash HNR? (optional reason)',
                      input: true,
                      onOk: (note) => decide(w.id, false, { note }),
                    })}
                    className="btn-danger"
                  >
                    Reject + Refund
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Survey URL + Quick Test Adjust */}
      <div className="grid md:grid-cols-2 gap-3 pt-2">
        <div className="card p-4 space-y-2.5">
          <p className="font-extrabold text-sm">Surveys Wall URL (MyLead / CPX)</p>
          <p className="text-[11px] text-slate-500">Paste your Survey URL here — Earn → Surveys tab updates instantly.</p>
          <input className="input text-xs" placeholder="https://..." value={surveyUrl} onChange={(e) => setSurveyUrl(e.target.value)} />
          <button onClick={saveSurvey} className="btn-primary !text-xs"><Save size={13} />Save Survey Link</button>
        </div>

        <div className="card p-4 space-y-2.5">
          <p className="font-extrabold text-sm">Adjust User Cash HNR (Test / Bonus)</p>
          <p className="text-[11px] text-slate-500">Credit or deduct withdrawable Offerwall HNR by Telegram ID.</p>
          <div className="grid grid-cols-2 gap-2">
            <input className="input num text-xs" placeholder="Telegram ID" value={adjTg} onChange={(e) => setAdjTg(e.target.value)} />
            <input className="input num text-xs" placeholder="± HNR (e.g. 2000)" value={adjAmt} onChange={(e) => setAdjAmt(e.target.value)} />
          </div>
          <button onClick={adjustUser} className="btn-violet !text-xs"><Plus size={13} />Update Cash HNR</button>
        </div>
      </div>
    </div>
  );
}
