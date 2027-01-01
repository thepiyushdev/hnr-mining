import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Coins, AlertCircle, ShieldCheck, ArrowUpRight, ArrowDownLeft } from 'lucide-react';

const fmt = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

function UpiBadge() {
  return (
    <span className="w-11 h-11 rounded-2xl bg-[#EEF6FF] border-2 border-[#D6E8FF] grid place-items-center shrink-0">
      <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none">
        <path d="M18.5 5L11 27h4.2l7.5-22h-4.2z" fill="#0066EB" />
        <path d="M23.5 5L16 27h4.2L27.7 5h-4.2z" fill="#007AFF" />
        <path d="M9.5 11.5L5 20.5h4.2l4.5-9H9.5z" fill="#0F172A" />
      </svg>
    </span>
  );
}

function PlayBadge() {
  return (
    <span className="w-11 h-11 rounded-2xl bg-[#EEF6FF] border-2 border-[#D6E8FF] grid place-items-center shrink-0">
      <svg viewBox="0 0 32 32" className="w-6 h-6" fill="none">
        <path d="M7 5.5v21l12-10.5L7 5.5z" fill="#1CB0F6" />
        <path d="M7 5.5l12 10.5 4.2-3.7L9.5 4.6C8.3 3.9 7 4.4 7 5.5z" fill="#0066EB" />
        <path d="M7 26.5l12-10.5 4.2 3.7-13.7 7.7c-1.2.7-2.5.2-2.5-.9z" fill="#FF4B4B" />
        <path d="M23.2 12.3L19 16l4.2 3.7 3.6-2c1.2-.7 1.2-2.7 0-3.4l-3.6-2z" fill="#007AFF" />
      </svg>
    </span>
  );
}

function UsdtBadge() {
  return (
    <span className="w-11 h-11 rounded-2xl overflow-hidden border border-[#E6ECF5] bg-white shrink-0 block">
      <img src="/ui/icon_usdt.webp" alt="USDT" className="w-full h-full object-cover scale-[1.08]" />
    </span>
  );
}

const METHODS = [
  {
    id: 'upi',
    title: 'UPI (INR)',
    sub: 'Instant bank transfer · Min ₹50 (1,000 Coins)',
    min: 1000,
    Badge: UpiBadge,
    destLabel: 'Your UPI ID',
    placeholder: 'yourname@ybl',
  },
  {
    id: 'redeem',
    title: 'Google Play Code',
    sub: 'Redeem code delivery · Min ₹50 (1,000 Coins)',
    min: 1000,
    Badge: PlayBadge,
    destLabel: 'Email or Phone for Code',
    placeholder: 'you@gmail.com',
  },
  {
    id: 'bep20',
    title: 'USDT (BEP-20)',
    sub: 'BSC crypto wallet · Min $1.00 (2,000 Coins)',
    min: 2000,
    Badge: UsdtBadge,
    destLabel: 'BEP-20 Wallet Address (0x...)',
    placeholder: '0x...',
  },
];

export default function CashWithdrawFlow({
  method,
  setMethod,
  hnrInput,
  setHnrInput,
  dest,
  setDest,
  minHnr,
  parsedHnr,
  offerBal,
  rate = 2000,
  canSwipe,
  destValid,
  submittingW,
  submitWithdraw,
  withdrawals = [],
  credits = [],
}) {
  const [step, setStep] = useState(0); // 0 = overview, 1 = select method, 2 = amount & details
  const [filter, setFilter] = useState('all');

  const meta = METHODS.find((m) => m.id === method) || METHODS[0];
  const inrBal = Math.floor((offerBal / rate) * 100);
  const usdtBal = (offerBal / rate).toFixed(2);
  const presets =
    method === 'bep20'
      ? [['2000', '$1'], ['4000', '$2'], ['10000', '$5']]
      : [['1000', '₹50'], ['2000', '₹100'], ['5000', '₹250']];

  const handleSelectMethod = (m) => {
    setMethod(m.id);
    if (Number(hnrInput || 0) < m.min) setHnrInput(String(m.min));
  };

  const handleMax = () => {
    const val = Math.max(minHnr, Math.floor(offerBal));
    setHnrInput(String(val));
  };

  const handleFinalSubmit = async () => {
    if (!canSwipe || submittingW) return;
    await submitWithdraw();
    setStep(0);
  };

  let errMsg = '';
  if (offerBal < minHnr) {
    errMsg = `Minimum ${fmt(minHnr)} Coins needed (need ${fmt(minHnr - offerBal)} more)`;
  } else if (parsedHnr < minHnr) {
    errMsg = `Minimum withdrawal is ${fmt(minHnr)} Coins`;
  } else if (parsedHnr > offerBal) {
    errMsg = `Amount exceeds your ${fmt(offerBal)} Coins balance`;
  }

  /* Combined transaction feed for Step 0 */
  const txList = [
    ...withdrawals.map((w) => {
      const isInr = String(w.wallet || '').startsWith('[UPI]') || String(w.wallet || '').startsWith('[REDEEM]');
      return {
        key: `w-${w.id}`,
        kind: 'debit',
        title: isInr ? `₹${Math.round((w.hnr_amount / rate) * 100)} Payout` : `$${Number(w.usdt_amount || 0).toFixed(2)} USDT Payout`,
        sub: w.wallet || 'Withdrawal',
        amount: `-${fmt(w.hnr_amount)}`,
        status: w.status || 'pending',
        ts: new Date(w.created_at || 0).getTime(),
      };
    }),
    ...credits.map((c, idx) => ({
      key: `c-${c.id || idx}`,
      kind: 'credit',
      title: c.title || c.source || 'Offer Reward',
      sub: c.network || 'Auto-credit',
      amount: `+${fmt(c.hnr_amount || c.amount || 0)}`,
      status: 'approved',
      ts: new Date(c.created_at || 0).getTime(),
    })),
  ]
    .sort((a, b) => b.ts - a.ts)
    .filter((x) => (filter === 'all' ? true : filter === 'credits' ? x.kind === 'credit' : x.kind === 'debit'));

  /* STEP 0: OVERVIEW + HISTORY */
  if (step === 0) {
    return (
      <div className="space-y-4">
        <div className="duo-card p-4 space-y-4 bg-white">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B]">Available Cash Balance</p>
              <p className="num text-[30px] leading-none font-extrabold text-[#0F172A] mt-1.5">
                {fmt(offerBal)} <span className="text-sm font-extrabold text-[#0066EB]">Coins</span>
              </p>
              <p className="text-[12px] font-bold text-[#64748B] mt-1">
                ≈ ₹{inrBal} INR · ${usdtBal} USDT
              </p>
            </div>
            <span className="w-14 h-14 rounded-2xl overflow-hidden border border-[#E6ECF5] bg-white shrink-0">
              <img src="/ui/cash_card.webp" alt="Cash" className="w-full h-full object-cover" />
            </span>
          </div>

          <button
            type="button"
            onClick={() => setStep(1)}
            className="btn-primary w-full !py-3.5 !text-[14px]"
          >
            Withdraw Now <ArrowRight size={16} strokeWidth={3} />
          </button>

          <p className="text-[11px] font-bold text-[#64748B] text-center flex items-center justify-center gap-1.5">
            <ShieldCheck size={14} className="text-[#0066EB]" /> UPI · Google Play · USDT BEP-20 · Paid in 24h
          </p>
        </div>

        <div className="duo-card p-4 space-y-3 bg-white">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] font-extrabold uppercase tracking-wide text-[#0F172A] flex items-center gap-1.5">
              <Coins size={15} className="text-[#0066EB]" /> History
            </p>
            <div className="inline-flex rounded-xl bg-[#F3F6FA] border border-[#E6ECF5] p-0.5">
              {[
                ['all', 'All'],
                ['credits', 'Credits'],
                ['debits', 'Payouts'],
              ].map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={`px-2.5 py-1 rounded-lg text-[10.5px] font-extrabold transition ${
                    filter === k ? 'duo-solid bg-[#0066EB] text-white' : 'text-[#64748B]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {txList.length === 0 ? (
            <p className="text-xs font-bold text-[#64748B] text-center py-5">No transactions yet.</p>
          ) : (
            <div className="divide-y-2 divide-[#F1F5F9]">
              {txList.map((tx) => (
                <div key={tx.key} className="py-3 flex items-center gap-3">
                  <span
                    className={`w-9 h-9 rounded-xl grid place-items-center shrink-0 border-2 ${
                      tx.kind === 'credit'
                        ? 'bg-[#EEF6FF] border-[#D6E8FF] text-[#0066EB]'
                        : 'bg-[#EEF6FF] border-[#D6E8FF] text-[#0066EB]'
                    }`}
                  >
                    {tx.kind === 'credit' ? <ArrowDownLeft size={16} strokeWidth={2.8} /> : <ArrowUpRight size={16} strokeWidth={2.8} />}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-extrabold text-[#0F172A] truncate">{tx.title}</p>
                    <p className="text-[10.5px] font-bold text-[#64748B] truncate">{tx.sub}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className={`num text-[13px] font-extrabold ${tx.kind === 'credit' ? 'text-[#0066EB]' : 'text-[#0F172A]'}`}>
                      {tx.amount}
                    </p>
                    <span
                      className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase ${
                        tx.status === 'approved'
                          ? 'bg-[#EEF6FF] text-[#0066EB]'
                          : tx.status === 'rejected'
                          ? 'bg-[#FFE5E5] text-[#D92626]'
                          : 'bg-[#EEF6FF] text-[#0066EB]'
                      }`}
                    >
                      {tx.status === 'approved' ? (tx.kind === 'credit' ? 'Credited' : 'Paid') : tx.status === 'rejected' ? 'Refunded' : 'Pending'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  /* STEP 1: SELECT PAYOUT METHOD */
  if (step === 1) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => setStep(0)} className="btn-soft !p-2.5 !rounded-xl">
            <ArrowLeft size={17} strokeWidth={3} />
          </button>
          <div>
            <h2 className="text-[18px] font-extrabold text-[#0F172A] leading-tight">Withdraw</h2>
            <p className="text-[11.5px] font-bold text-[#64748B]">Choose payout method</p>
          </div>
        </div>

        <div className="space-y-2.5">
          {METHODS.map((m) => {
            const active = method === m.id;
            const Badge = m.Badge;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectMethod(m)}
                className={`w-full text-left rounded-2xl p-3.5 border-2  flex items-center gap-3.5 transition active:translate-y-[2px] ${
                  active ? 'bg-[#EEF6FF] border-[#0066EB]' : 'bg-white border-[#E6ECF5]'
                }`}
              >
                <Badge />
                <div className="flex-1 min-w-0">
                  <p className="text-[14.5px] font-extrabold text-[#0F172A] leading-tight">{m.title}</p>
                  <p className="text-[11.5px] font-bold text-[#64748B] mt-0.5">{m.sub}</p>
                </div>
                <span
                  className={`w-6 h-6 rounded-full grid place-items-center shrink-0 border-2 ${
                    active ? 'duo-solid bg-[#0066EB] border-[#0066EB] text-white' : 'bg-white border-[#D0D0D0]'
                  }`}
                >
                  {active && <Check size={14} strokeWidth={3.2} />}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setStep(2)}
          className="btn-primary w-full !py-3.5 !text-[14px]"
        >
          Continue <ArrowRight size={16} strokeWidth={3} />
        </button>
      </div>
    );
  }

  /* STEP 2: ENTER AMOUNT & PAYOUT DESTINATION */
  const Badge = meta.Badge;
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => setStep(1)} className="btn-soft !p-2.5 !rounded-xl">
          <ArrowLeft size={17} strokeWidth={3} />
        </button>
        <div className="flex-1 min-w-0">
          <h2 className="text-[18px] font-extrabold text-[#0F172A] leading-tight">Withdraw Amount</h2>
          <p className="text-[11.5px] font-bold text-[#64748B]">{meta.title}</p>
        </div>
        <Badge />
      </div>

      <div className="duo-card p-4 space-y-4 bg-white">
        <div className="rounded-2xl bg-[#F3F6FA] border border-[#E6ECF5] px-3.5 py-2.5 flex items-center justify-between">
          <span className="text-[11.5px] font-extrabold text-[#64748B]">Available</span>
          <span className="num text-[13px] font-extrabold text-[#0F172A]">
            {fmt(offerBal)} Coins ({method === 'bep20' ? `$${usdtBal}` : `₹${inrBal}`})
          </span>
        </div>

        {/* Amount Input with inline MAX */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11.5px] font-extrabold">
            <span className="text-[#0F172A]">Coins to Withdraw</span>
            <span className="num text-[#0066EB]">
              {method === 'bep20'
                ? `Receive: $${(parsedHnr / rate).toFixed(2)} USDT`
                : `Receive: ₹${Math.floor((parsedHnr / rate) * 100)} INR`}
            </span>
          </div>

          <div className="relative">
            <input
              type="number"
              min={minHnr}
              step={100}
              value={hnrInput}
              onChange={(e) => setHnrInput(e.target.value)}
              className="input num !pr-20 !text-[18px] !font-extrabold"
              placeholder={String(minHnr)}
            />
            <button
              type="button"
              onClick={handleMax}
              className="duo-solid absolute right-2 top-1/2 -translate-y-1/2 rounded-xl bg-[#0066EB] text-white px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider active:scale-95"
              style={{ boxShadow: '0 2px 0 #0066EB' }}
            >
              MAX
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {presets.map(([val, tag]) => {
              const sel = String(hnrInput) === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => setHnrInput(val)}
                  className={`py-2 rounded-xl text-[12px] font-extrabold border-2 transition ${
                    sel ? 'duo-solid bg-[#0066EB] border-[#0066EB] text-white' : 'bg-[#F3F6FA] border-[#E6ECF5] text-[#0F172A]'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>

          {errMsg && (
            <p className="flex items-center gap-1.5 text-[11.5px] font-extrabold text-[#EA2B2B] pt-0.5">
              <AlertCircle size={14} className="shrink-0" /> {errMsg}
            </p>
          )}
        </div>

        {/* Payout Destination */}
        <div className="space-y-1.5">
          <label className="text-[11.5px] font-extrabold text-[#0F172A] block">{meta.destLabel}</label>
          <input
            value={dest}
            onChange={(e) => setDest(e.target.value)}
            placeholder={meta.placeholder}
            className="input"
          />
          {!destValid && dest.trim().length > 0 && (
            <p className="text-[11px] font-extrabold text-[#EA2B2B]">Enter valid {meta.title} details</p>
          )}
        </div>

        <button
          type="button"
          disabled={!canSwipe || submittingW}
          onClick={handleFinalSubmit}
          className="btn-primary w-full !py-3.5 !text-[14px]"
        >
          {submittingW ? 'Processing…' : 'Confirm Withdraw'}
        </button>

        <p className="text-[11px] font-bold text-[#64748B] text-center">
          Admin verifies &amp; sends payout within 24 hours
        </p>
      </div>
    </div>
  );
}
