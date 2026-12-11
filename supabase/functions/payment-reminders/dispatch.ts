import webPush from "npm:web-push@3.6.7";
import { timingSafeEqual } from "node:crypto";
import { dispatchOil } from "./oil-dispatch.mjs";
import { bogotaClock, dueInTwoDays, alertText, appleSubscription } from "./rules.mjs";

const env=(key:string)=>Deno.env.get(key)||"";
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
const same=(left:string,right:string)=>{
  const enc=new TextEncoder(), a=enc.encode(left),b=enc.encode(right);
  return a.length===b.length&&timingSafeEqual(a,b);
};

export async function handle(req:Request){
  if(req.method!=="POST")return json({error:"method"},405);
  const secret=env("MOTO_CRON_SECRET");
  if(secret.length<32||!same(req.headers.get("x-moto-cron")||"",secret))return json({error:"unauthorized"},401);
  const {today,hour}=bogotaClock(new Date());
  const probe=new URL(req.url).searchParams.get("check")==="config";
  if(!probe&&(hour<8||hour>=12))return json({skipped:"outside-reminder-window"});
  const base=env("SUPABASE_URL"), backendKey=env("SUPABASE_SERVICE_ROLE_KEY");
  const subject=env("MOTO_VAPID_SUBJECT"), publicKey=env("MOTO_VAPID_PUBLIC"), privateKey=env("MOTO_VAPID_PRIVATE");
  if(!base||!backendKey||!subject||!publicKey||!privateKey)return json({error:"config"},503);
  try { webPush.setVapidDetails(subject,publicKey,privateKey); } catch { return json({error:"config"},503); }
  const rest=async(path:string,method:string,body?:unknown)=>{
    const response=await fetch(base+"/rest/v1/"+path,{method,redirect:"error",signal:AbortSignal.timeout(8000),
      headers:{apikey:backendKey,Authorization:"Bearer "+backendKey,"Content-Type":"application/json"},
      body:body===undefined?undefined:JSON.stringify(body)});
    if(!response.ok)throw new Error("db");
    return response;
  };
  const rpc=async(name:string,args:unknown)=>(await rest("rpc/"+name,"POST",args)).json();
  if(probe){
    try {
      // Schema-only checks, with zero returned subscription or financial records.
      await rest("moto_payment_push?select=user_id,oil_enabled&limit=0","GET");
      await rest("moto_oil_push_runs?select=user_id&limit=0","GET");
      const apple=await fetch("https://web.push.apple.com/",{method:"HEAD",redirect:"manual",signal:AbortSignal.timeout(6000)});
      return json({configured:true,schema:true,appleStatus:apple.status});
    }catch{return json({error:"configuration-check-failed"},503);}
  }
  const counts={submitted:0,expired:0,failed:0};
  let cursor:string|null=null;
  try {
    do {
      const rows=await rpc("moto_payment_targets",{p_date:today,p_after:cursor});
      if(!rows.length)break;
      for(const row of rows) {
        if(!appleSubscription(row.subscription))continue;
        const payments=dueInTwoDays(row.budget,today);
        if(!payments.length)continue;
        const endpoint=row.subscription.endpoint;
        const claimed=await rpc("moto_payment_claim",{p_user:row.user_id,p_date:today,p_version:row.version,
          p_endpoint:endpoint,p_show_amount:row.show_amount});
        if(!claimed)continue;
        let outcome:"submitted"|"expired"|"failed"="submitted";
        try{
          await webPush.sendNotification(row.subscription,JSON.stringify({kind:"payments",body:alertText(payments,row.show_amount)}),
            {vapidDetails:{subject,publicKey,privateKey},TTL:3600,timeout:7000,topic:"moto-"+today});
        }catch(e){
          const code=(e as {statusCode?:number})?.statusCode;
          outcome=code===404||code===410?"expired":"failed";
        }
        counts[outcome]++;
        await rest("moto_payment_push_runs?user_id=eq."+row.user_id+"&reminder_on=eq."+today,"PATCH",{outcome});
        if(outcome==="expired")
          await rest("moto_payment_push?user_id=eq."+row.user_id+"&subscription->>endpoint=eq."+encodeURIComponent(endpoint),"DELETE");
      }
      cursor=rows.length===100?rows.at(-1).user_id:null;
    }while(cursor);
    const oil = await dispatchOil({rpc,rest,today,send:(subscription:Parameters<typeof webPush.sendNotification>[0], payload:unknown)=>
      webPush.sendNotification(subscription,JSON.stringify(payload),{TTL:3600,timeout:7000})});
    return json({...counts,oil});
  } catch {
    // Never log credentials, subscription URLs, notification text, or financial rows.
    return json({error:"dispatch-incomplete",...counts},503);
  }
}
