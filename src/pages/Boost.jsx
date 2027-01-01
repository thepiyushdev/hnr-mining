import { useEffect, useState, useCallback } from 'react';
import { Plus, Cpu, Check, RefreshCw, Layers } from 'lucide-react';
import { sb } from '../lib/supabase';
import { f, Sk, toast, celebrate } from '../components/ui.jsx';

const tierOf = (p) => (p < 3 ? 'STARTER' : p < 5 ? 'POPULAR' : p < 25 ? 'PRO' : 'WHALE');

const machineIconOf = (m) => {
  const p = Number(m.price_usdt || 0);
  const name = String(m.name || '').toLowerCase();
  if (name.includes('titan') || p >= 25) return { src: '/ui/icon_titan_v5.webp', crop: false };
  if (name.includes('quantum') || p >= 10) return { src: '/ui/icon_quantum_v4.webp', crop: false };
  if (name.includes('pro') || p >= 5) return { src: '/ui/icon_miner_pro.webp', crop: true };
  if (name.includes('turbo') || p >= 3) return { src: '/ui/icon_miner_v2.webp', crop: true };
  return { src: '/ui/icon_miner_v1.webp', crop: true };
};

export default function Boost({ go }) {
  const [arm, setArm] = useState(null);
  const [ms, setMs] = useState([]);
  const [p, setP] = useState(null);
  const [s, setS] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [err, setErr] = useState(null);

  const load = useCallback(async () => {
    setErr(null);
    const [a, b, c] = await Promise.all([
      sb.from('machines').select('id,name,price_usdt,boost_pct,active').eq('active', true).order('price_usdt', { ascending: true }),
      sb.rpc('get_profile'),
      sb.rpc('get_state'),
    ]);
    if (a.error) { setErr(a.error.message); toast('error', 'Could not load machines', a.error.message); }
    if (b.error || c.error) toast('error', 'Could not load your stats', (b.error || c.error).message);
    setMs(a.data || []);
    setP(b.data);
    setS(c.data);
    setLoaded(true);
  }, []);

  useEffect(() => { load(); }, [load]);

  const buy = async (m) => {
    if (arm !== m.id) {
      setArm(m.id);
      setTimeout(() => setArm((a) => (a === m.id ? null : a)), 4000);
      return toast('warn', 'Tap again to confirm', `${m.name} · $${m.price_usdt} USDT`);
    }
    setArm(null);
    const { error } = await sb.rpc('buy_machine', { mid: m.id });
    if (error) return toast('error', 'Purchase failed', error.message);
    celebrate({ title: 'Machine activated', value: '+' + m.boost_pct + '%', sub: m.name + ' · permanent boost' });
    load();
  };

  const owned = (n) => p?.machines?.filter((x) => x.name === n).length || 0;
  if (!loaded) return <div className="p-4 space-y-3.5"><Sk c="h-28" /><Sk c="h-52" /><Sk c="h-52" /></div>;

  const base = Number(s?.rate || 0);
  const mb = Number(s?.machine_boost || 0);

  return (
    <div className="p-4 space-y-3.5">
      <div className="duo-card p-4 space-y-3.5 bg-white">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="lbl">Permanent boost</p>
            <p className="num text-[28px] leading-none font-extrabold text-[#0066EB] mt-1.5">+{mb}%</p>
          </div>
          <div className="text-right">
            <p className="lbl">USDT balance</p>
            <p className="num text-[28px] leading-none font-extrabold text-[#0F172A] mt-1.5">{f(p?.usdt)}</p>
          </div>
        </div>
        <button type="button" onClick={() => go?.('Wallet')} className="btn-soft w-full">
          <Plus size={15} strokeWidth={3} /> Deposit USDT
        </button>
      </div>

      {ms.length === 0 && (
        <div className="duo-card p-8 text-center space-y-3 bg-white">
          <Cpu className="mx-auto text-[#AFAFAF]" size={34} />
          <p className="font-extrabold text-[#0F172A]">{err ? 'Could not load machines' : 'No machines available yet'}</p>
          <p className="text-xs font-bold text-[#64748B]">{err || 'Check back soon.'}</p>
          <button type="button" onClick={load} className="btn-soft mx-auto"><RefreshCw size={13} /> Retry</button>
        </div>
      )}

      {ms.map((m) => {
        const tier = tierOf(Number(m.price_usdt));
        const isWhale = tier === 'WHALE';
        const n = owned(m.name);
        const delta = (base * Number(m.boost_pct)) / 100;
        const total = base * (1 + (mb + Number(m.boost_pct)) / 100);
        const ico = machineIconOf(m);

        return (
          <div key={m.id} className="duo-card overflow-hidden bg-white">
            <div className="h-1.5" style={{ backgroundColor: isWhale ? '#007AFF' : '#0066EB' }} />
            <div className="p-4 space-y-3.5">
              <div className="flex items-center gap-3.5">
                <span className="w-14 h-14 rounded-2xl overflow-hidden shrink-0 border border-[#E6ECF5] bg-white block">
                  <img
                    src={ico.src}
                    alt={m.name}
                    loading="lazy"
                    decoding="async"
                    className={`w-full h-full object-cover ${ico.crop ? 'scale-[1.08]' : ''}`}
                  />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                        isWhale ? 'bg-[#EEF6FF] text-[#0066EB] border border-[#D6E8FF]' : 'bg-[#EEF6FF] text-[#0066EB] border border-[#D6E8FF]'
                      }`}
                    >
                      {tier}
                    </span>
                    {n > 0 && (
                      <span className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-extrabold bg-[#EEF6FF] text-[#0066EB] border border-[#D6E8FF]">
                        <Check size={10} strokeWidth={3} /> Owned ×{n}
                      </span>
                    )}
                  </div>
                  <p className="font-extrabold text-[15.5px] text-[#0F172A] truncate mt-1">{m.name}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="num text-[22px] leading-none font-extrabold text-[#0F172A]">${m.price_usdt}</p>
                  <p className="lbl mt-1">USDT</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  ['Boost', '+' + m.boost_pct + '%', true],
                  ['Gain', '+' + f(delta), false],
                  ['Total /hr', f(total), false],
                ].map(([l, v, hi]) => (
                  <div key={l} className="inset p-2.5">
                    <p className="lbl">{l}</p>
                    <p className={`num text-[14.5px] font-extrabold mt-1 ${hi ? (isWhale ? 'text-[#0066EB]' : 'text-[#0066EB]') : 'text-[#0F172A]'}`}>{v}</p>
                  </div>
                ))}
              </div>

              <button type="button" onClick={() => buy(m)} className={`${isWhale ? 'btn-amber' : 'btn-primary'} w-full !py-3`}>
                {arm === m.id ? 'Tap again to confirm' : n > 0 ? 'Buy another' : 'Buy now'} · <span className="num">${m.price_usdt}</span>
              </button>
            </div>
          </div>
        );
      })}

      {ms.length > 0 && (
        <p className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#64748B] pt-1">
          <Layers size={12} /> Machine boosts stack permanently
        </p>
      )}
    </div>
  );
}
