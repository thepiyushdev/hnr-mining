// supabase functions deploy verify-bep20-deposit
// secrets: BSCSCAN_API_KEY ; optional BSCSCAN_API_URL (default: Etherscan V2 multichain endpoint, chainid 56 = BNB Chain)
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type'};
const out=(o:unknown,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{...cors,'Content-Type':'application/json'}});
const USDT='0x55d398326f99059ff775485246999027b3197955';
const TRANSFER='0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const addr=(t:string)=>'0x'+t.slice(26).toLowerCase();
Deno.serve(async req=>{
  if(req.method==='OPTIONS') return new Response('ok',{headers:cors});
  try{
    const url=Deno.env.get('SUPABASE_URL')!;
    const asUser=createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:req.headers.get('Authorization')!}}});
    const {data:{user}}=await asUser.auth.getUser(); if(!user) return out({error:'unauthorized'},401);
    const {amount,tx_hash,from_address}=await req.json();
    if(!/^0x[0-9a-fA-F]{64}$/.test(tx_hash)||!/^0x[0-9a-fA-F]{40}$/.test(from_address)||!(amount>0)) return out({error:'Invalid input'},400);
    const db=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const {data:dep,error:ie}=await db.from('deposits').insert({user_id:user.id,amount,tx_hash:tx_hash.toLowerCase(),from_address:from_address.toLowerCase()}).select().single();
    if(ie) return out({error:ie.code==='23505'?'This TxHash was already submitted':ie.message},409); // UNIQUE blocks replay
    const {data:s}=await db.from('app_settings').select('value').eq('key','deposit_address').single();
    const admin=s!.value.toLowerCase();
    const api=Deno.env.get('BSCSCAN_API_URL')??'https://api.etherscan.io/v2/api?chainid=56';
    const r=await (await fetch(`${api}&module=proxy&action=eth_getTransactionReceipt&txhash=${tx_hash}&apikey=${Deno.env.get('BSCSCAN_API_KEY')}`)).json();
    const rc=r.result;
    if(rc&&rc.status==='0x1'){
      const log=rc.logs.find((l:any)=>l.address.toLowerCase()===USDT&&l.topics[0]===TRANSFER&&addr(l.topics[2])===admin&&addr(l.topics[1])===from_address.toLowerCase());
      if(log){
        const got=Number(BigInt(log.data)/10n**14n)/1e4; // USDT on BSC = 18 decimals
        if(got>=amount*0.999){
          const {data:ok}=await db.from('deposits').update({status:'approved',amount:got}).eq('id',dep.id).eq('status','pending').select();
          if(ok?.length) await db.rpc('service_credit',{uid:user.id,amt:got});
          return out({status:'approved',amount:got});
        }
        await db.from('deposits').update({note:`on-chain ${got} < claimed`}).eq('id',dep.id);
      }
    }
    return out({status:'pending'}); // not found/mismatch/not yet indexed -> manual admin review
  }catch(e){return out({error:String(e)},500);}
});
