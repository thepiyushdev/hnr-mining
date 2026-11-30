import {sb} from './supabase';
export const tg=window.Telegram?.WebApp;
export const refLink=c=>`https://t.me/${import.meta.env.VITE_BOT_USERNAME}?startapp=${c}`;
export const openLink=u=>u.startsWith('https://t.me/')&&tg?.openTelegramLink?tg.openTelegramLink(u):tg?.openLink?tg.openLink(u,{try_instant_view:false}):window.open(u,'_blank');
export const shareRef=c=>{const l=refLink(c);openLink(`https://t.me/share/url?url=${encodeURIComponent(l)}&text=${encodeURIComponent('⛏️ Mine HNR with me!')}`)};
export async function telegramLogin(body){
  const {data,error}=await sb.functions.invoke('telegram-auth',{body});
  if(error||!data?.token_hash) throw new Error(error?.message||data?.error||'Login failed');
  const r=await sb.auth.verifyOtp({token_hash:data.token_hash,type:'magiclink'});
  if(r.error) throw r.error;
}
