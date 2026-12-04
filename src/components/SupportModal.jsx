import { useEffect, useState, useRef, useCallback } from 'react';
import { X, Send, Headphones, ShieldCheck } from 'lucide-react';
import { toast } from './ui.jsx';

export default function SupportModal({ onClose }) {
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  const initData = window.Telegram?.WebApp?.initData || '';
  const tgId = window.Telegram?.WebApp?.initDataUnsafe?.user?.id || 0;

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const r = await fetch('/api/support-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'get_messages', initData, telegram_id: tgId }),
      });
      const j = await r.json();
      if (j?.ok) setMsgs(j.messages || []);
    } catch {}
    if (!quiet) setLoading(false);
  }, [initData, tgId]);

  useEffect(() => {
    load();
    const iv = setInterval(() => load(true), 5000);
    return () => clearInterval(iv);
  }, [load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [msgs.length]);

  const send = async (e) => {
    e?.preventDefault();
    const clean = text.trim();
    if (!clean || sending) return;
    setSending(true);
    setText('');
    const temp = { id: 'tmp-' + Date.now(), sender: 'user', message: clean, created_at: new Date().toISOString() };
    setMsgs((prev) => [...prev, temp]);
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light');

    try {
      const r = await fetch('/api/support-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send_message', initData, telegram_id: tgId, text: clean }),
      });
      const j = await r.json();
      if (!r.ok || !j?.ok) {
        toast('error', 'Failed', j?.error || 'Could not send');
      } else {
        await load(true);
      }
    } catch (err) {
      toast('error', 'Network error', err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center" onClick={onClose}>
      <div
        className="w-full max-w-md h-[82vh] bg-white rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-pop border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 bg-gradient-to-r from-violet-600 via-fuchsia-600 to-emerald-500 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-sm grid place-items-center">
              <Headphones size={18} />
            </div>
            <div>
              <p className="text-sm font-extrabold leading-tight">HanuraCoin Support</p>
              <p className="text-[10px] text-white/85 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" /> Live Admin Desk · Replies via App &amp; Bot
              </p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-xl bg-white/15 grid place-items-center active:scale-90 transition">
            <X size={16} />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-slate-50">
          <div className="rounded-2xl p-3 bg-violet-50 border border-violet-100 flex gap-2 text-[11px] text-violet-800">
            <ShieldCheck size={15} className="shrink-0 mt-0.5 text-violet-600" />
            <span>Need help with deposits, Offerwall rewards, or BEP-20 USDT withdrawals? Message us below — our team replies directly here and on Telegram.</span>
          </div>

          {loading && <p className="text-center text-xs text-slate-400 py-6">Loading chat…</p>}
          {!loading && msgs.length === 0 && (
            <p className="text-center text-xs text-slate-400 py-8">No messages yet. Say hi below!</p>
          )}

          {msgs.map((m) => {
            const isUser = m.sender === 'user';
            return (
              <div key={m.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${
                    isUser
                      ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white rounded-br-sm'
                      : 'bg-white border border-slate-200 text-ink rounded-bl-sm'
                  }`}
                >
                  {!isUser && <p className="text-[9px] font-extrabold uppercase tracking-wider text-emerald-600 mb-0.5">Support Team</p>}
                  <p className="whitespace-pre-wrap break-words">{m.message}</p>
                  <p className={`text-[9px] mt-1 text-right ${isUser ? 'text-white/70' : 'text-slate-400'}`}>
                    {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <form onSubmit={send} className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0 pb-[max(env(safe-area-inset-bottom),12px)]">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write your message to support…"
            className="input flex-1 text-xs"
          />
          <button
            type="submit"
            disabled={!text.trim() || sending}
            className="w-10 h-10 rounded-xl bg-g-violet text-white grid place-items-center shrink-0 shadow-glow-violet disabled:opacity-40 active:scale-95 transition"
          >
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}
