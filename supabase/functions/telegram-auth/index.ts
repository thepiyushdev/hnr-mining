// supabase functions deploy telegram-auth --no-verify-jwt
// secrets: TELEGRAM_BOT_TOKEN  (optional ALLOW_DEV=true for local dev login — NEVER in production)
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
const enc=new TextEncoder();
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type'};
const hmac=async(key:Uint8Array,msg:string)=>new Uint8Array(await crypto.subtle.sign('HMAC',await crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['sign']),enc.encode(msg)));
const hex=(b:Uint8Array)=>[...b].map(x=>x.toString(16).padStart(2,'0')).join('');
const out=(o:unknown,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{...cors,'Content-Type':'application/json'}});
Deno.serve(async req=>{
  if(req.method==='OPTIONS') return new Response('ok',{headers:cors});
  try{
    const {initData,start_param,dev_id}=await req.json();
    let u:any;
    if(initData){
      const p=new URLSearchParams(initData);const hash=p.get('hash');p.delete('hash');
      const dcs=[...p.entries()].map(([k,v])=>`${k}=${v}`).sort().join('\n');
      const secret=await hmac(enc.encode('WebAppData'),Deno.env.get('TELEGRAM_BOT_TOKEN')!);
      if(hex(await hmac(secret,dcs))!==hash) return out({error:'bad signature'},401);
      if(Date.now()/1000-Number(p.get('auth_date'))>86400) return out({error:'initData expired'},401);
      u=JSON.parse(p.get('user')!);
    }else if(dev_id&&Deno.env.get('ALLOW_DEV')==='true'){u={id:Number(dev_id),first_name:'Dev',username:'dev'+dev_id};}
    else return out({error:'unauthorized'},401);
    const admin=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const email=`tg${u.id}@telegram.hnr`;
    const {data:ex}=await admin.from('users').select('id').eq('telegram_id',u.id).maybeSingle();
    if(!ex){await admin.auth.admin.createUser({email,email_confirm:true,user_metadata:{telegram_id:String(u.id),username:u.username??null,first_name:u.first_name??null,avatar_url:u.photo_url??null,ref:start_param??null}});}
    else await admin.from('users').update({username:u.username??null,first_name:u.first_name??null,avatar_url:u.photo_url??null}).eq('telegram_id',u.id);
    const {data,error}=await admin.auth.admin.generateLink({type:'magiclink',email});
    if(error) throw error;
    return out({token_hash:data.properties.hashed_token});
  }catch(e){return out({error:String(e)},500);}
});
