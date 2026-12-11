import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {bogotaClock,dueInTwoDays,alertText,appleSubscription} from "../supabase/functions/payment-reminders/rules.mjs";

assert.deepEqual(bogotaClock(new Date("2026-12-18T12:59:00Z")),{today:"2026-12-18",hour:7});
assert.deepEqual(bogotaClock(new Date("2026-12-18T13:00:00Z")),{today:"2026-12-18",hour:8});
assert.deepEqual(bogotaClock(new Date("2027-01-01T03:00:00Z")),{today:"2026-12-31",hour:22});
const source=fs.readFileSync(new URL("../app.js",import.meta.url),"utf8");
const core=source.slice(source.indexOf("function paymentDate("),source.indexOf("function paymentStatusLabel("));
const fixture={
  cat:{Plan:40000,Cuota:120000,Servicios:83000,Efectivo:20000,Otro:47000,SinMonto:0,Traslado:30000,Previo:90000},
  payDays:{Plan:20,Cuota:20,Servicios:20,Efectivo:20,Otro:20,SinMonto:20,Traslado:20},
  payStarts:{Plan:"2026-01",Cuota:"2026-01",Servicios:"2026-01",Efectivo:"2026-01",Otro:"2026-01",SinMonto:"2026-01",Traslado:"2026-01"},
  payRuleHistory:[{name:"Previo",from:"2026-01",until:"2027-01",day:20,budget:90000}],
  paidOutside:[
    {name:"Efectivo",month:"2026-12",dueDate:"2026-12-20",paidAt:"2026-12-16",budget:20000},
    {name:"Otro",month:"2026-12",dueDate:"2026-12-20",expenseId:3,budget:47000},
    {name:"Traslado",month:"2026-12",dueDate:"2026-12-20",expenseId:6,budget:30000}],
  e:[
    {id:1,c:"Plan",f:"2026-12-17",v:20000},
    {id:2,c:"Cuota",f:"2026-12-15",v:120000},
    {id:3,c:"Otro",f:"2026-12-16",v:45000},
    {id:4,c:"Servicios",f:"2026-12-19",v:83000},
    {id:6,c:"Traslado",f:"2026-11-29",v:30000,paymentMonth:"2026-12"}
  ]
};
function expected(budget,today) {
  const NativeDate=Date, instant=Date.parse(today+"T12:00:00Z");
  const ControlledDate=class extends NativeDate{constructor(...a){if(a.length)super(...a);else super(instant);}};
  const ctx={S:{b:budget},Date:ControlledDate,iso:d=>d.toISOString().slice(0,10),today};
  const due=new Date(instant+2*864e5).toISOString().slice(0,10);ctx.due=due;
  vm.createContext(ctx);
  return JSON.parse(vm.runInContext(core+`
    JSON.stringify(paymentNames().flatMap(name=>{
      const month=due.slice(0,7);
      if(plannedPaymentDate(name,month)!==due)return [];
      const state=paymentState(name,month,today);
      return state.paid?[]:[{name,due,amount:state.remaining}];
    }))
  `,ctx));
}
const sort=a=>[...a].sort((a,b)=>a.name.localeCompare(b.name));
const earlyMonth=structuredClone(fixture);
earlyMonth.payDays={Plan:1};earlyMonth.payStarts={Plan:"2026-01"};earlyMonth.paidOutside=[];earlyMonth.payRuleHistory=[];
const lastDay=structuredClone(earlyMonth);lastDay.payDays.Plan=31;
for(const [input,today] of [[fixture,"2026-12-18"],[fixture,"2026-12-17"],[lastDay,"2027-02-26"],[lastDay,"2028-02-27"],[earlyMonth,"2026-12-30"],[earlyMonth,"2027-01-30"],[earlyMonth,"2026-01-30"],[lastDay,"2026-04-28"]]){
  assert.deepEqual(sort(dueInTwoDays(input,today)),sort(expected(input,today)),today);
}
assert.equal(dueInTwoDays(fixture,"2026-12-18").length,5);
assert.equal(dueInTwoDays(fixture,"2026-12-18").find(x=>x.name==="Otro").amount,2000);
assert.equal(dueInTwoDays(null,"2026-12-18").length,0);
assert(!/COP|Plan|Servicios/.test(alertText(dueInTwoDays(fixture,"2026-12-18"),false)));
assert.match(alertText(dueInTwoDays(fixture,"2026-12-18"),true),/Saldo pendiente.*COP/);
const subscription={endpoint:"https://web.push.apple.com/example",keys:{p256dh:"B"+"A".repeat(86),auth:"A".repeat(22)}};
assert(appleSubscription(subscription));
for(const endpoint of ["http://web.push.apple.com/example","https://web.push.apple.com:8080/example","https://web.push.apple.com.evil.test/example","https://web.push.apple.com@evil.test/example","https://web.push.apple.com/#foo","https://192.168.0.1/test"]){
 assert(!appleSubscription({...subscription,endpoint}));
}
console.log("Payment dates and Bogotá cutoff, v98 payment parity, privacy, Apple provider allowlist passed");
