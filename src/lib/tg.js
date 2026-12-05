import {sb} from './supabase';
export const tg=window.Telegram?.WebApp;
export const refLink=c=>`https://t.me/${import.meta.env.VITE_BOT_USERNAME}?start=${c}`;
export const openLink=u=>u.startsWith('https://t.me/')&&tg?.openTelegramLink?tg.openTelegramLink(u):tg?.openLink?tg.openLink(u,{try_instant_view:false}):window.open(u,'_blank');
export const shareRef=(c,lang='en')=>{
  const l=refLink(c);
  const txt=lang==='hi'
    ?'🔥 Free Stage 0 Mining + Instant BEP-20 USDT!\n\n⛏️ HanuraCoin ($HNR) free mine karo (Q1 2027 Airdrop)\n💸 Simple app tasks complete karo → 2,000 Cash HNR = $1 USDT direct withdraw\n🎁 Mere link se join karo 👇'
    :'🔥 Free Stage 0 Mining + Instant BEP-20 USDT Withdrawals!\n\n⛏️ Mine HanuraCoin ($HNR) early for Q1 2027 Airdrop\n💸 Complete quick offers → 2,000 Cash HNR = $1 USDT\n🎁 Join with my link to start 👇';
  openLink(`https://t.me/share/url?url=${encodeURIComponent(l)}&text=${encodeURIComponent(txt)}`);
};
export async function telegramLogin(body){
  const {data,error}=await sb.functions.invoke('telegram-auth',{body});
  if(error||!data?.token_hash) throw new Error(error?.message||data?.error||'Login failed');
  const r=await sb.auth.verifyOtp({token_hash:data.token_hash,type:'magiclink'});
  if(r.error) throw r.error;
}
