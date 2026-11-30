import 'dotenv/config';import {Bot,InlineKeyboard} from 'grammy';import {createClient} from '@supabase/supabase-js';
const {BOT_TOKEN,BOT_USERNAME,WEBAPP_URL,SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY}=process.env;
const db=createClient(SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY),bot=new Bot(BOT_TOKEN);
const kb=()=>new InlineKeyboard().webApp('⛏️ Launch HNR Miner',WEBAPP_URL);
async function getUser(from,ref){
  let {data:u}=await db.from('users').select('*').eq('telegram_id',from.id).maybeSingle();
  if(!u){ // trigger creates the users row + referral link from user_metadata.ref
    await db.auth.admin.createUser({email:`tg${from.id}@telegram.hnr`,email_confirm:true,
      user_metadata:{telegram_id:String(from.id),username:from.username??null,first_name:from.first_name??null,ref:ref||null}});
    ({data:u}=await db.from('users').select('*').eq('telegram_id',from.id).maybeSingle());
  }
  return u;
}
const link=u=>`https://t.me/${BOT_USERNAME}?startapp=${u.ref_code}`;
bot.command('start',async c=>{await getUser(c.from,c.match?.trim());
  await c.reply(`Welcome to HNR Mining, ${c.from.first_name}! ⛏️\nMine HNR Points every 3 hours, invite friends and climb into the Top 20,000.`,{reply_markup:kb()});});
bot.command('balance',async c=>{const u=await getUser(c.from);
  await c.reply(`💰 HNR Points: ${Number(u.points).toFixed(2)}\n💵 USDT: ${Number(u.usdt).toFixed(2)}\n✅ Verified referrals: ${u.verified_refs}`,{reply_markup:kb()});});
bot.command('refer',async c=>{const u=await getUser(c.from);
  await c.reply(`👥 Verified referrals: ${u.verified_refs}\nYour link:\n${link(u)}\n\nA referral is verified after your friend claims their first 3-hour session.`);});
bot.catch(e=>console.error(e.message));
bot.start();
