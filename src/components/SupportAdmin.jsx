import { useEffect, useState, useCallback } from 'react';
import { Send, RefreshCw, MessageCircle } from 'lucide-react';
import { toast } from './ui.jsx';

export default function SupportAdmin({ pw }) {
  const [msgs, setMsgs] = useState([]);
  const [users, setUsers] = useState({});
  const [activeId, setActiveId] = useState(null);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch('/api/support-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'admin_list', pw }),
    });
    const j = await r.json();
    if (j?.ok) {
      setMsgs(j.messages || []);
      setUsers(j.users || {});
      if (!activeId && j.messages?.length) setActiveId(j.messages[0].telegram_id);
    }
  }, [pw, activeId]);

  useEffect(() => { load(); }, [load]);

  const sendReply = async () => {
    if (!activeId || !reply.trim() || sending) return;
    setSending(true);
    const r = await fetch('/api/support-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'admin_reply', pw, telegram_id: activeId, text: reply.trim() }),
    });
    const j = await r.json();
    setSending(false);
    if (j?.ok) {
      toast('success', 'Reply sent to App & Telegram');
      setReply('');
      load();
    } else {
      toast('error', 'Failed', j?.error);
    }
  };

  const threadIds = [...new Set(msgs.map((m) => m.telegram_id))];
  const thread = msgs.filter((m) => m.telegram_id === activeId).slice().reverse();

  return (
    <div className="grid md:grid-cols-3 gap-3">
      <div className="card p-3 space-y-2">
        <div className="flex items-center justify-between">
          <p className="font-extrabold text-xs">User Chats ({threadIds.length})</p>
          <button onClick={load} className="btn-soft !p-1.5"><RefreshCw size={12} /></button>
        </div>
        {threadIds.length === 0 && <p className="text-xs text-slate-400 py-4 text-center">No support messages yet.</p>}
        <div className="space-y-1.5 max-h-[60vh] overflow-y-auto">
          {threadIds.map((id) => {
            const u = users[id];
            const last = msgs.find((m) => m.telegram_id === id);
            return (
              <button
                key={id}
                onClick={() => setActiveId(id)}
                className={`w-full text-left p-2.5 rounded-xl border text-xs transition ${
                  activeId === id ? 'bg-violet-50 border-violet-300' : 'bg-white border-slate-200'
                }`}
              >
                <p className="font-bold text-ink truncate">@{u?.username || u?.first_name || id}</p>
                <p className="num text-[10px] text-slate-400">ID: {id}</p>
                {last && <p className="text-[11px] text-slate-500 truncate mt-0.5">{last.message}</p>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="md:col-span-2 card p-4 flex flex-col justify-between min-h-[420px] space-y-3">
        {!activeId ? (
          <div className="m-auto text-center text-xs text-slate-400 space-y-1">
            <MessageCircle size={20} className="mx-auto text-slate-300" />
            <p>Select a user thread to view &amp; reply</p>
          </div>
        ) : (
          <>
            <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
              {thread.map((m) => (
                <div key={m.id} className={`flex ${m.sender === 'admin' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-xs ${m.sender === 'admin' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-ink'}`}>
                    <p className="whitespace-pre-wrap">{m.message}</p>
                    <p className={`text-[9px] mt-1 ${m.sender === 'admin' ? 'text-white/75' : 'text-slate-400'}`}>{new Date(m.created_at).toLocaleString()}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-2 pt-2 border-t border-slate-100">
              <input
                className="input flex-1 text-xs"
                placeholder="Type reply (sends to App + Telegram bot)…"
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendReply()}
              />
              <button disabled={sending || !reply.trim()} onClick={sendReply} className="btn-primary !text-xs">
                <Send size={13} />Reply
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
