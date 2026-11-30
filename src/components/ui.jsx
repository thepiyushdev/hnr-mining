const T={indigo:'bg-indigo-50 text-indigo-600',emerald:'bg-emerald-50 text-emerald-600',amber:'bg-amber-50 text-amber-600',sky:'bg-sky-50 text-sky-600',rose:'bg-rose-50 text-rose-600',slate:'bg-slate-100 text-slate-600',violet:'bg-violet-50 text-violet-600'};
const P={green:'bg-emerald-50 text-emerald-600',amber:'bg-amber-50 text-amber-600',indigo:'bg-indigo-50 text-indigo-600',slate:'bg-slate-100 text-slate-500',rose:'bg-rose-50 text-rose-600'};
const B={indigo:'from-indigo-500 to-blue-500',emerald:'from-emerald-400 to-emerald-500',amber:'from-amber-400 to-amber-500'};
export const f=n=>Number(n||0).toLocaleString(undefined,{maximumFractionDigits:2});
export const Ico=({i:I,c='indigo',s=18})=><span className={`w-9 h-9 shrink-0 rounded-xl grid place-items-center ${T[c]}`}><I size={s}/></span>;
export const Pill=({c='slate',children})=><span className={`pill ${P[c]}`}>{children}</span>;
export const Bar=({v,c='indigo'})=><div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className={`h-full rounded-full bg-gradient-to-r ${B[c]} transition-all`} style={{width:`${Math.min(100,Math.max(0,v*100))}%`}}/></div>;
export const stat=s=>({approved:'green',paid:'green',pending:'amber',rejected:'rose'}[s]||'slate');
