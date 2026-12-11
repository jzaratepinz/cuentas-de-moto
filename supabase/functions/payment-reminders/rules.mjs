// Civil dates in Bogotá; adding days in UTC intentionally ignores server timezone.
const zone = new Intl.DateTimeFormat("en-CA", {
  timeZone:"America/Bogota", year:"numeric", month:"2-digit", day:"2-digit",
  hour:"2-digit", hourCycle:"h23"
});
export function bogotaClock(now) {
  const fields = Object.fromEntries(zone.formatToParts(now).map(({type,value})=>[type,value]));
  return {today:fields.year+"-"+fields.month+"-"+fields.day,hour:Number(fields.hour)};
}
const day = ms=>new Date(ms).toISOString().slice(0,10);
const plus = (date,n)=>day(Date.parse(date+"T00:00:00Z")+n*86400000);
const list = value=>Array.isArray(value)?value.filter(item=>item&&typeof item==="object"):[];
const obj = value=>value&&typeof value==="object"&&!Array.isArray(value)?value:{};
const entry = (map,key)=>Object.hasOwn(map,key)?map[key]:undefined;
export function dueInTwoDays(raw, today) {
  const b=obj(raw), due=plus(today,2), month=due.slice(0,7);
  const [year,mon]=month.split("-").map(Number), last=new Date(Date.UTC(year,mon,0)).getUTCDate();
  const days=obj(b.payDays), starts=obj(b.payStarts), categories=obj(b.cat);
  const history=list(b.payRuleHistory), paid=list(b.paidOutside), expenses=list(b.e);
  const marks=new Map(), links=new Map(), historyByName=new Map();
  for(const row of paid) {
    if(row.month===month&&!marks.has(row.name))marks.set(row.name,row);
    if(row.expenseId!=null)links.set(Number(row.expenseId),{name:row.name,month:row.month});
  }
  for(const rule of history)
    if(rule.from<=month&&month<rule.until&&!historyByName.has(rule.name))historyByName.set(rule.name,rule);
  const expenseByName=new Map();
  for(const row of expenses) {
    if(typeof row.f!=="string"||row.f>today)continue;
    const link=links.get(Number(row.id));
    if((row.paymentMonth||(link?.name===row.c?link.month:null)||row.f.slice(0,7))!==month)continue;
    const state=expenseByName.get(row.c)||{spent:0,linked:false};
    state.spent+=Number(row.v)||0;
    const paidRecord=marks.get(row.c);
    if(paidRecord?.expenseId!=null&&Number(paidRecord.expenseId)===Number(row.id))state.linked=true;
    expenseByName.set(row.c,state);
  }
  const result=[];
  for(const name of new Set([...Object.keys(days),...historyByName.keys(),...marks.keys()])) {
    if(typeof name!=="string"||!name.trim())continue;
    const rule=historyByName.get(name)||(month>=(entry(starts,name)||today.slice(0,7))
      ?{day:entry(days,name),budget:entry(categories,name)}:null);
    const mark=marks.get(name), date=mark?.dueDate;
    if(date ? date!==due : rule?.day
      ? (!Number.isInteger(Number(rule.day))||Number(rule.day)<1||Number(rule.day)>31||Math.min(Number(rule.day),last)!==Number(due.slice(-2)))
      : (!mark||due!==month+"-01"))continue;
    const budget=Number(mark?.budget??rule?.budget??entry(categories,name))||0;
    const state=expenseByName.get(name)||{spent:0,linked:false};
    if(mark&&(mark.expenseId==null||(state.linked&&state.spent>=budget)))continue;
    if(budget>0&&state.spent>=budget)continue;
    const amount=Math.max(0,budget-state.spent);
    result.push({name,due,amount:Number.isFinite(amount)?amount:0});
  }
  return result;
}
const pesos=new Intl.NumberFormat("es-CO",{style:"currency",currency:"COP",maximumFractionDigits:0});
export function alertText(payments, showAmount) {
  const count=payments.length;
  const base=count===1?"Tienes un pago que vence en dos días.":`Tienes ${count} pagos que vencen en dos días.`;
  const total=payments.reduce((sum,row)=>sum+row.amount,0);
  return showAmount&&Number.isFinite(total)&&total>0?`${base} Saldo pendiente: ${pesos.format(total)} COP.`:base;
}
// Production enrollment and dispatch accept only Apple Web Push HTTPS endpoints.
export function appleSubscription(sub) {
  try {
    if(typeof sub?.endpoint!=="string"||sub.endpoint.length>2048)return false;
    const url=new URL(sub.endpoint);
    return url.protocol==="https:"&&/^[a-z0-9-]+\.push\.apple\.com$/.test(url.hostname) &&
      !url.port&&!url.username&&!url.password&&!url.hash&&url.pathname!=="/" &&
      /^B[A-Za-z0-9_-]{86}$/.test(sub.keys?.p256dh||"")&&/^[A-Za-z0-9_-]{22}$/.test(sub.keys?.auth||"");
  }catch{return false;}
}
