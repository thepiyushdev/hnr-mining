import React, { useState, useEffect } from 'react';
import { sb } from './lib/supabase';
import Home from './pages/Home';
import Tasks from './pages/Tasks';
import Boost from './pages/Boost';
import Refer from './pages/Refer';
import Wallet from './pages/Wallet';
import Profile from './pages/Profile';
import Admin from './pages/Admin';

export default function App() {
  const [tab, setTab] = useState('home');
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function init() {
      try {
        const { data: { user } } = await sb.auth.getUser();
        if (user) {
          const { data } = await sb.from('users').select('is_admin').eq('id', user.id).maybeSingle();
          if (data?.is_admin) setIsAdmin(true);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white grid place-items-center">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-sm font-medium text-slate-400">Loading HanuraCoin...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col pb-20 select-none">
      <div className="flex-1 overflow-y-auto">
        {tab === 'home' && <Home />}
        {tab === 'tasks' && <Tasks />}
        {tab === 'boost' && <Boost />}
        {tab === 'refer' && <Refer />}
        {tab === 'wallet' && <Wallet />}
        {tab === 'profile' && <Profile />}
        {tab === 'admin' && <Admin />}
      </div>

      <nav className="fixed bottom-0 left-0 right-0 bg-slate-900/90 backdrop-blur-lg border-t border-slate-800 px-4 py-2 flex justify-around items-center z-40 max-w-md mx-auto">
        <button onClick={() => setTab('home')} className={`flex flex-col items-center py-1 px-3 rounded-xl transition ${tab === 'home' ? 'text-indigo-400 bg-indigo-500/10' : 'text-slate-400 hover:text-slate-200'}`}>
          <span className="text-lg">🏠</span>
          <span className="text-[10px] font-semibold mt-0.5">Home</span>
        </button>
        <button onClick={() => setTab('tasks')} className={`flex flex-col items-center py-1 px-3 rounded-xl transition ${tab === 'tasks' ? 'text-indigo-400 bg-indigo-500/10' : 'text-slate-400 hover:text-slate-200'}`}>
          <span className="text-lg">📋</span>
          <span className="text-[10px] font-semibold mt-0.5">Tasks</span>
        </button>
        <button onClick={() => setTab('boost')} className={`flex flex-col items-center py-1 px-3 rounded-xl transition ${tab === 'boost' ? 'text-indigo-400 bg-indigo-500/10' : 'text-slate-400 hover:text-slate-200'}`}>
          <span className="text-lg">⚡</span>
          <span className="text-[10px] font-semibold mt-0.5">Boost</span>
        </button>
        <button onClick={() => setTab('refer')} className={`flex flex-col items-center py-1 px-3 rounded-xl transition ${tab === 'refer' ? 'text-indigo-400 bg-indigo-500/10' : 'text-slate-400 hover:text-slate-200'}`}>
          <span className="text-lg">👥</span>
          <span className="text-[10px] font-semibold mt-0.5">Refer</span>
        </button>
        <button onClick={() => setTab('wallet')} className={`flex flex-col items-center py-1 px-3 rounded-xl transition ${tab === 'wallet' ? 'text-indigo-400 bg-indigo-500/10' : 'text-slate-400 hover:text-slate-200'}`}>
          <span className="text-lg">💰</span>
          <span className="text-[10px] font-semibold mt-0.5">Wallet</span>
        </button>
        {isAdmin && (
          <button onClick={() => setTab('admin')} className={`flex flex-col items-center py-1 px-3 rounded-xl transition ${tab === 'admin' ? 'text-indigo-400 bg-indigo-500/10' : 'text-slate-400 hover:text-slate-200'}`}>
            <span className="text-lg">🛡️</span>
            <span className="text-[10px] font-semibold mt-0.5">Admin</span>
          </button>
        )}
      </nav>
    </div>
  );
}
