// Vercel cron: daily Telegram broadcast. Env: CRON_SECRET, BOT_TOKEN (or TELEGRAM_BOT_TOKEN), WEBAPP_URL,
// SUPABASE_URL (or VITE_SUPABASE_URL), SUPABASE_SERVICE_ROLE_KEY, optional BOT_USERNAME.
import {createClient} from '@supabase/supabase-js';
export const config={maxDuration:60};
const BATCH=25,BUDGET_MS=50000,COOLDOWN_H=20;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const MSGS=[
  "🚀 Keep supporting HanuraCoin! Don't forget to claim & restart your 3-hour mining session. Refer more friends to earn +500 HNR & 10% lifetime commission before the Q1 2027 launch!",
  "⛏️ Your miner is waiting! Claim your points and start a fresh 3-hour session — every session brings you closer to the Top 20,000 airdrop.",
  "👥 Teamwork pays! Invite friends: you get +500 HNR when they start mining, plus 10% lifetime commission on their mining. Share your link now!",
  "🔥 Halvings are coming as the community grows — mining rates drop at every stage. Mine today while rates are higher and keep your referrals active!",
];
const bot=m=>process.env.BOT_TOKEN||process.env.TELEGRAM_BOT_TOKEN?`https://api.telegram.org/bot${process.env.BOT_TOKEN||process.env.TELEGRAM_BOT_TOKEN}/${m}`:null;
const tg=async(m,body)=>(await fetch(bot(m),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})).json();
async function send(chat_id,text,reply_markup){
  let r=await tg('sendMessage',{chat_id,text,reply_markup,disable_web_page_preview:true});
  if(r.error_code===429){await sleep((r.parameters?.retry_after||1)*1000+300);r=await tg('sendMessage',{chat_id,text,reply_markup,disable_web_page_preview:true})}
  return r;
}
export default async function handler(req,res){
  const secret=process.env.CRON_SECRET;
  if(!secret) return res.status(500).json({error:'CRON_SECRET not configured'});
  if(req.headers.authorization!==`Bearer ${secret}`) return res.status(401).json({error:'unauthorized'});
  if(!bot('getMe')) return res.status(500).json({error:'BOT_TOKEN missing'});
  const db=createClient(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY);
  const username=process.env.BOT_USERNAME||process.env.VITE_BOT_USERNAME||(await tg('getMe',{})).result?.username;
  const webapp=process.env.WEBAPP_URL||`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL||process.env.VERCEL_URL}`;
  const text=MSGS[Math.floor(Date.now()/864e5)%MSGS.length];
  const t0=Date.now();let sent=0,blocked=0,failed=0,more=true;
  while(Date.now()-t0<BUDGET_MS){
    const cutoff=new Date(Date.now()-COOLDOWN_H*36e5).toISOString();
    const {data:users,error}=await db.from('users').select('id,telegram_id,ref_code')
      .eq('banned',false).not('telegram_id','is',null).or(`last_notified_at.is.null,last_notified_at.lt.${cutoff}`).order('id').limit(BATCH);
    if(error) return res.status(500).json({error:error.message,sent,blocked,failed});
    if(!users.length){more=false;break}
    const started=Date.now();
    await Promise.all(users.map(async u=>{
      try{
        const link=u.ref_code?`https://t.me/${username}?start=${u.ref_code}`:`https://t.me/${username}`;
        const r=await send(u.telegram_id,text,{inline_keyboard:[
          [{text:'⛏️ Launch HNR Miner',web_app:{url:webapp}}],
          [{text:'👥 Invite Friends',url:`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent('⛏️ Mine HNR with me!')}`}]]});
        if(r.ok) sent++;else if(r.error_code===403) blocked++;else failed++;   // 403 = user blocked the bot -> ignore silently
      }catch{failed++}
    }));
    await db.from('users').update({last_notified_at:new Date().toISOString()}).in('id',users.map(u=>u.id)); // mark attempted so nobody is retried today
    await sleep(Math.max(0,1000-(Date.now()-started)));                       // ~25 msgs/sec, under Telegram's ~30/sec limit
  }
  res.status(200).json({sent,blocked,failed,more_remaining:more&&Date.now()-t0>=BUDGET_MS});
}
