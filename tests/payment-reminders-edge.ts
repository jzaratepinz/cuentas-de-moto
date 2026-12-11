import assert from "node:assert/strict";
import webPush from "npm:web-push@3.6.7";
import { handle } from "../supabase/functions/payment-reminders/dispatch.ts";
const keys=webPush.generateVAPIDKeys(),secret="fixture-fixture-fixture-fixture-1234";
for(const [key,value] of Object.entries({
  MOTO_CRON_SECRET:secret, MOTO_VAPID_SUBJECT:"mailto:fixture@example.com",
  MOTO_VAPID_PUBLIC:keys.publicKey,MOTO_VAPID_PRIVATE:keys.privateKey,
  SUPABASE_URL:"https://supabase.fixture",SUPABASE_SERVICE_ROLE_KEY:"mock-service-only"
}))Deno.env.set(key,value);
let now="2026-12-18T13:01:00Z";
const realDate=Date;
globalThis.Date=class extends realDate {
  constructor(...args:any[]){super(args.length===0?now:args[0]);}
} as DateConstructor;
// Date.UTC is inherited and fixed only for constructors with no arguments in dispatcher tests.
const recorded:any[]=[], outcomes:any[]=[], claimed=new Set<string>();
const subscription=(name:string)=>({endpoint:"https://web.push.apple.com/"+name,
  keys:{p256dh:"B"+"A".repeat(86),auth:"A".repeat(22)}});
const row=(id:string,due:number,show_amount:boolean)=>{
  return {user_id:id,subscription:subscription(id),show_amount,version:1,
    budget:{cat:{Plan:12345},payDays:{Plan:due},payStarts:{Plan:"2026-12"},e:[],paidOutside:[]}};
};
const rows=[row("normal",20,false),row("later",21,false),row("stale",20,true),row("expired",20,true)];
const sent:string[]=[];
webPush.sendNotification = (async (sub:any,message:any)=>{
  sent.push(sub.endpoint);
  const payload=JSON.parse(message);
  if(sub.endpoint.endsWith("/expired"))throw {statusCode:410};
  assert.equal(payload.kind,"payments");assert(!payload.body.includes("COP"));assert(!payload.body.includes("Plan"));
  return {statusCode:201,body:"",headers:{}};
}) as typeof webPush.sendNotification;
globalThis.fetch=(async (url:any,options:any)=>{
  assert.equal(options.headers.Authorization,"Bearer mock-service-only");
  recorded.push([String(url),options.method]);
  const req=options.body?JSON.parse(options.body):{};
  if(String(url).endsWith("/rpc/moto_payment_targets"))return Response.json(rows.filter(r=>!claimed.has(r.user_id)));
  if(String(url).endsWith("/rpc/moto_oil_targets"))return Response.json([]);
  if(String(url).endsWith("/rpc/moto_payment_claim")) {
    if(req.p_user==="stale"||claimed.has(req.p_user))return Response.json(false);
    claimed.add(req.p_user);return Response.json(true);
  }
  if(String(url).includes("/moto_payment_push_runs?"))outcomes.push(req.outcome);
  return new Response(null,{status:204});
}) as typeof fetch;
const request=(token=secret,method="POST")=>new Request("https://example.test/api",{method,headers:{"x-moto-cron":token}});
assert.equal((await handle(request("wrong"))).status,401);
assert.equal((await handle(request(secret,"GET"))).status,405);
now="2026-12-18T12:58:00Z";
assert.equal((await (await handle(request())).json()).skipped,"outside-reminder-window");
assert.equal(recorded.length,0);
now="2026-12-18T13:01:00Z";
assert.deepEqual(await (await handle(request())).json(),{submitted:1,expired:1,failed:0,oil:{submitted:0,expired:0,failed:0}});
assert.deepEqual(outcomes,["submitted","expired"]);
assert.equal(sent.length,2);
assert(recorded.some(([url,method])=>url.includes("user_id=eq.expired")&&method==="DELETE"));
assert.deepEqual(await (await handle(request())).json(),{submitted:0,expired:0,failed:0,oil:{submitted:0,expired:0,failed:0}});
assert.equal(sent.length,2);
console.log("Edge handler: secret, HTTP method, Bogotá window, old snapshots, expired subscription, duplicate run, no financial detail by default.");
