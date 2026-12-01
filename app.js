const portable = document.documentElement.hasAttribute("data-portable");
var K=portable ? "cuentasmoto-portatil-" + document.documentElement.dataset.portable : "cuentasmoto1",S=null;
if(!portable){
  try {
    const legacyKey="cuentasmoto-portatil-iphone";
    ["","_bak","_cloud","_auth","_owner"].forEach(suffix=>{
      const previous=legacyKey+suffix,current=K+suffix;
      if(!localStorage.getItem(current)){const value=localStorage.getItem(previous);if(value)localStorage.setItem(current,value);}
    });
  } catch(e) {}
}
try{var _raw=localStorage.getItem(K);if(_raw&&!localStorage.getItem(K+"_bak"))localStorage.setItem(K+"_bak",_raw);S=JSON.parse(_raw)}catch(e){}
if(portable && !S) S=JSON.parse(document.getElementById("portable-data").textContent);
if(!S||!S.s){S={s:{galon:15500,kmgal:110,mant:120,fijos:0,dias:26},d:[],g:[]}}
var P="hoy";
var VEHICLE_FIELDS=["mo","doc","p27","ov","ohist","m","t","dp","iv","pc","cx"];
function vehicleCopy(value){return JSON.parse(JSON.stringify(value==null?{}:value))}
function vehicleSnapshot(id){var v={id:id};VEHICLE_FIELDS.forEach(function(k){v[k]=vehicleCopy(S[k])});return v}
function storeActiveVehicle(){if(!Array.isArray(S.vehicles)||!S.activeVehicleId)return;var i=S.vehicles.findIndex(function(v){return v.id===S.activeVehicleId});if(i<0)return;var v=vehicleSnapshot(S.activeVehicleId);S.vehicles[i]=v}
function restoreActiveVehicle(){var v=(S.vehicles||[]).find(function(x){return x.id===S.activeVehicleId});if(v)VEHICLE_FIELDS.forEach(function(k){S[k]=vehicleCopy(v[k])})}
function ensureVehicles(){if(!Array.isArray(S.vehicles)||!S.vehicles.length){S.activeVehicleId="moto-1";S.vehicles=[vehicleSnapshot(S.activeVehicleId)]}else{if(!S.activeVehicleId||!S.vehicles.some(function(v){return v.id===S.activeVehicleId}))S.activeVehicleId=S.vehicles[0].id;restoreActiveVehicle()}if(!Array.isArray(S.ohist))S.ohist=[];if(!S.ov)S.ov={}}
function renderVehicles(){var s=$("vehicle-select");if(!s)return;var id=S.activeVehicleId;s.replaceChildren(...S.vehicles.map(function(v,i){var m=v.mo||{},name=[m.placa,m.marca,m.linea].filter(Boolean).join(" · ")||("Mi moto "+(i+1));return new Option(name,v.id)}));s.value=id}
function save(){storeActiveVehicle();S.ts=Date.now();queueSave()}
function $(i){return document.getElementById(i)}
const pesos = new Intl.NumberFormat("es-CO", {useGrouping:"always", maximumFractionDigits:0});
function cop(n) {
  const value = Math.round(Number(n) || 0);
  return (value < 0 ? "-$" : "$") + pesos.format(Math.abs(value));
}
function moneyField(value) { return value === "" || value == null ? "" : cop(value); }
document.addEventListener("input", event => {
  const field = event.target;
  if (!field.matches("input[data-pesos]") || event.isComposing) return;
  const signed = field.id === "opening-amount" && field.value.startsWith("-");
  const raw = signed ? field.value.slice(1) : field.value;
  if (!/^[$\s.\d]*$/.test(raw)) return;
  const digitsAfter = field.value.slice(field.selectionStart).replace(/\D/g, "").length;
  const digits = raw.replace(/\D/g, "");
  if (digits && !Number.isSafeInteger(Number(digits))) return;
  field.value = (signed ? "-" : "") + moneyField(digits);
  let cursor = field.value.length;
  for (let left = digitsAfter; left && cursor; ) {
    if (/\d/.test(field.value[--cursor])) left--;
  }
  field.setSelectionRange(cursor, cursor);
}, true);
function iso(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
function money(v){return parseInt(String(v).replace(/\D/g,""),10)||0}
function num(v){return parseFloat(String(v).replace(",","."))||0}
function msg(t){var m=$("msg");m.textContent=t;m.className="show";setTimeout(function(){m.className=""},1600)}
function uid(){return Date.now()+Math.floor(Math.random()*1000)}
function range(){return rng(P,"f")}
function currentWeek(today = new Date()) {
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const thursday = new Date(Date.UTC(monday.getFullYear(), monday.getMonth(), monday.getDate() + 3));
  const yearStart = Date.UTC(thursday.getUTCFullYear(), 0, 1);
  const number = Math.ceil(((thursday - yearStart) / 86400000 + 1) / 7);
  return { start: iso(monday), end: iso(sunday), number };
}
function updateWeekLabels() {
  const week = currentWeek();
  document.querySelectorAll('button[data-p="semana"]').forEach(button => {
    button.textContent = "Semana " + week.number;
    button.title = dmy(week.start) + " a " + dmy(week.end);
  });
}
function calc(rr, dates){var r=rr||range(),s=S.s;
  const included = f => f>=r[0] && f<=r[1] && (!dates || dates.has(f));
  var d=S.d.filter(function(x){return included(x.f)});
  var g=S.g.filter(function(x){return included(x.f)});
  var sn={},o={ing:0,com:0,km:0,h:0,gas:0,apps:{}};
  d.forEach(function(x){var kk=x.f+x.app,c;if(x.com!=null)c=x.com;else if(s.cm&&s.cm[x.app]=="fix"){c=sn[kk]?0:((s.cf&&s.cf[x.app])||0);sn[kk]=1}else c=x.ing*((s.com&&s.com[x.app])||0)/100;o.ing+=x.ing;o.com+=c;o.km+=x.km;o.h+=x.h;
    var a=o.apps[x.app]||(o.apps[x.app]={ing:0,com:0,km:0,h:0});a.ing+=x.ing;a.com+=c;a.km+=x.km;a.h+=x.h});
  Object.keys(S.k||{}).forEach(function(f){if(included(f)){o.km+=S.k[f].km;o.h+=S.k[f].h}});Object.keys(S.x||{}).forEach(function(f){if(included(f))o.ing+=S.x[f].bon+S.x[f].prop+S.x[f].otr});o.comb=s.kmgal>0?o.km/s.kmgal*s.galon:0;
  o.mant=o.km*s.mant;
  var gs=0,ms=0,fs=0;o.cats=Object.create(null);g.forEach(function(x){const group=motoGroup(x.c);if(group==="fuel")gs+=x.v;else if(group==="maintenance")ms+=x.v;else if(group==="fixed")fs+=x.v;else{o.gas+=x.v;o.cats[x.c]=(o.cats[x.c]||0)+x.v}});o.eg=o.comb;o.em=o.mant;o.gs=gs;if(s.gmode=="real")o.comb=gs;if(s.mmode=="real")o.mant=ms;
  var dw={};d.forEach(function(x){dw[x.f]=1});o.dias=Object.keys(dw).length;o.ef=s.fijos/(s.dias||26)*o.dias;o.fijos=s.fmode=="real"?fs:o.ef;o.ob=((["soat","tec","imp","seg"].reduce((sum,key)=>sum+projectedValue(key),0))/12)/(s.dias||26)*o.dias;
  o.neta=o.ing-o.com-o.comb-o.mant-o.gas-o.fijos;
  o.personal=(S.b?.e || []).reduce((total,gasto) =>
    included(gasto.f) ? total+gasto.v : total, 0);
  o.disponible=o.neta-o.personal;
  o.cashMovement=o.ing-o.com-g.reduce((sum,expense)=>sum+expense.v,0)-o.personal;
  return o}
function openingBalance(month) {
  const balances = S.openingBalances || {};
  const anchor = Object.keys(balances).filter(key => key <= month).sort().pop();
  if (anchor === month) return balances[anchor];
  const [year, number] = month.split("-").map(Number);
  const previousEnd = iso(new Date(year, number - 1, 0));
  const movement = calc([anchor ? anchor + "-01" : "0000-01-01", previousEnd, 1]).cashMovement;
  return (anchor ? balances[anchor] : 0) + movement;
}
function row(a,b,c){return'<div class="kv"><span>'+a+'</span><b'+(c?' class="'+c+'"':'')+'>'+b+'</b></div>'}
function renderRes(){var o=calc();
  var nh=o.h>0?o.neta/o.h:0;
  $("nh").textContent=cop(o.neta);$("nh").className="big "+(o.neta>=0?"pos":"neg");
  $("nv").textContent=o.ing>0?cop(nh)+" por hora trabajada ("+o.h.toFixed(1).replace(".",",")+" h)":"Aún no hay ingresos en este periodo";
  var gt=o.com+o.comb+o.mant+o.gas+o.fijos;$("mini").innerHTML='<div class="card tile"><div class="mute">Ingresos</div><div class="num">'+cop(o.ing)+'</div></div><div class="card tile"><div class="mute">Gastos totales</div><div class="num neg">'+cop(gt)+'</div></div>';var pk=o.km>0?o.neta/o.km:0;$("fmini").innerHTML=[["Bruto por km",o.km>0?cop(o.ing/o.km):"—"],["Tras comisión por km",o.km>0?cop((o.ing-o.com)/o.km):"—"],["Gastos por km",o.km>0?cop((o.com+o.comb+o.mant+o.gas+o.fijos)/o.km):"—"],["Neto por km",o.km>0?cop(pk):"—"]].map(function(x){return'<div class="card tile"><div class="mute">'+x[0]+'</div><div class="num" style="font-size:22px">'+x[1]+'</div></div>'}).join("");
  $("kv").innerHTML=row("Ingreso bruto",cop(o.ing))+row("Comisión de las apps","− "+cop(o.com))+row("Gasolina"+(S.s.gmode=="real"?" (registrada)":" (calculada)"),"− "+cop(o.comb))+row(S.s.mmode=="real"?"Mantenimiento (registrado)":"Desgaste de la moto (calculado)","− "+cop(o.mant))+Object.keys(o.cats).map(function(k){return row(esc(k),"− "+cop(o.cats[k]))}).join("")+row("Gastos fijos"+(S.s.fmode=="real"?" (los que usted registra)":" ("+o.dias+" días trabajados)"),"− "+cop(o.fijos))+row("Ganancia neta",cop(o.neta),o.neta>=0?"pos":"neg")+row("Neta por hora",cop(nh),nh>=0?"pos":"neg")+row("Neta por km",cop(pk),pk>=0?"pos":"neg")+row("Kilómetros",o.km.toFixed(1).replace(".",","))+'<p class="mute">Referencia calculada, solo informativa: gasolina '+cop(o.eg)+' · desgaste '+cop(o.em)+' · fijos '+cop(o.ef)+'. Lo que cuenta es lo que usted registra como gasto.</p>';
  var k=Object.keys(o.apps);
  if(!k.length){$("apps").innerHTML='<p class="mute">Sin ingresos en este período.</p>';return}
  k.sort(function(a,b){var x=o.apps[a],y=o.apps[b];return(y.ing-y.com)-(x.ing-x.com)});
  var h="<table><tr><th>App</th><th>Ingreso</th><th>Comisión</th><th>Neto</th></tr>";
  k.forEach(function(n){var a=o.apps[n];h+="<tr><td>"+n+"</td><td>"+cop(a.ing)+"</td><td>"+cop(a.com)+"</td><td>"+cop(a.ing-a.com)+"</td></tr>"});
  $("apps").innerHTML=h+"</table><p class=\"mute\">Neto es el ingreso menos la comisión, antes de gasolina y desgaste.</p>"}
function renderHistOld(){var l=[];
  S.d.forEach(function(x){l.push({t:"d",id:x.id,f:x.f,a:x.app+" · "+cop(x.ing),b:x.day?"cierre del día":x.km+" km, "+x.h+" h"})});
  S.g.forEach(function(x){l.push({t:"g",id:x.id,f:x.f,a:x.c+" · − "+cop(x.v),b:""})});
  l.sort(function(a,b){return a.f<b.f?1:a.f>b.f?-1:b.id-a.id});
  if(!l.length){$("hist").innerHTML='<p class="mute">Todavía no hay registros. Empiece con el ingreso de hoy.</p>';return}
  $("hist").innerHTML=l.slice(0,10).map(function(x){return'<div class="item"><div><div>'+x.a+'</div><div class="mute">'+dmy(x.f)+(x.b?" · "+x.b:"")+'</div></div><button class="x" data-t="'+x.t+'" data-id="'+x.id+'" aria-label="Borrar registro">Borrar</button></div>'}).join("")}
function renderSet(){var s=S.s;$("sg").value=moneyField(s.galon);$("sk").value=String(s.kmgal).replace(".",",");$("sm").value=moneyField(s.mant);$("sf").value=moneyField(s.fijos);$("sd").value=s.dias||26;$("smeta").value=moneyField(s.meta||1000);$("sfm").value=s.fmode||"real";$("sgm").value=s.gmode||"calc";$("smm").value=s.mmode||"calc";$("comis").innerHTML=APPS.map(function(a){return'<div><label for="cp_'+a+'">'+a+'</label><input id="cp_'+a+'" inputmode="decimal" value="'+String((s.com&&s.com[a])||0).replace('.',',')+'"></div>'}).join("");
  $("cpk").textContent="Costo variable actual: "+cop(s.kmgal>0?s.galon/s.kmgal+s.mant:0)+" por km. Su tarifa por km debe quedar por encima de esto."}
function all(){fix();updateWeekLabels();renderHist();renderRes();renderSet();renderBud();renderGC();renderIni();renderIni2();renderMoto();renderMoto2();renderCom();renderJ();renderAx();renderOb();refreshDateWeekdays()}
$("f").value=iso(new Date());
$("saveS").onclick=function(){S.s={galon:money($("sg").value),kmgal:num($("sk").value),mant:money($("sm").value),fijos:money($("sf").value),dias:money($("sd").value)||26,meta:money($("smeta").value)||1000,fmode:$("sfm").value,com:getCom(),cf:_cf,cm:_cm,gmode:$("sgm").value,mmode:$("smm").value};save();all();msg("Ajustes guardados")};
$("chips").onclick=function(e){var b=e.target.closest("button");if(!b)return;P=b.dataset.p;$("fcus").hidden=P!="cus";
  [].forEach.call($("chips").children,function(c){c.className=c==b?"":"sec"});renderRes()};
var APPS=["Didi","Picap","Uber","Yango","inDrive"];var COL=["#1b4fd8","#0b7d56","#e08a00","#c23b2e","#7a4fd0","#0097a7","#b0408a","#7d8a96"];
function esc(t){return String(t).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function fix(){if(!S.profile)S.profile={};if(!S.k)S.k={};Object.keys(S.k).forEach(function(f){if(!S.d.some(function(x){return x.f==f}))delete S.k[f]});if(!S.gc)S.gc=["Gasolina","Mantenimiento","Parqueadero","Peajes","Comida","Multa","Repuestos","Otro"];S.s.gmode=S.s.gmode||"calc";if(!S.v3){S.v3=1;Object.assign(S.s,{galon:16500,kmgal:110,mant:130,fijos:1200000,dias:24,meta:1000})}if(!S.mo)S.mo={};if(!S.m)S.m=[];if(!S.t)S.t=[];if(!S.doc)S.doc={};if(!S.x)S.x={};if(!S.v5){S.v5=1;S.s.gmode="real";S.s.mmode="real";S.s.fmode="real";if(S.gc&&S.gc.indexOf("Gastos fijos")<0)S.gc.push("Gastos fijos")}if(!S.ax)S.ax=[];if(!S.ob)S.ob={soat:0,tec:0,imp:0};if(!S.dp)S.dp={};if(!S.p27)S.p27={soat:S.ob.soat||0,tec:S.ob.tec||0,imp:S.ob.imp||0,seg:S.ob.seg||0};if(S.ob.seg==null)S.ob.seg=0;syncApps();if(!S.iv)S.iv={};if(!S.pc)S.pc={};if(!S.cx)S.cx=[];if(!S.v6){S.v6=1;["Repuestos","Aceite","Llantas","Kit de arrastre","Frenos","Lavadas"].forEach(function(c){if(S.gc.indexOf(c)<0)S.gc.push(c)})}Object.keys(S.x).forEach(function(f){if(!S.d.some(function(x){return x.f==f}))delete S.x[f]});S.s.mmode=S.s.mmode||"calc";if(!S.s.com)S.s.com={Didi:15,Picap:15,Uber:15,Yango:15,inDrive:15};if(!S.b)S.b={cat:{Arriendo:0,Servicios:0,Mercado:0,Comida:0,Transporte:0,Salud:0,Ocio:0,Otros:0},e:[]};if(!S.b.payDays)S.b.payDays={};if(!S.b.paidOutside)S.b.paidOutside=[];if(!S.v4){S.v4=1;["Deudas","Parqueadero","Plan","SOAT y tecnomecánica"].forEach(function(c){if(!(c in S.b.cat))S.b.cat[c]=0})}ensureVehicles()}
function getCom(){var c={};APPS.forEach(function(a){c[a]=num($("cp_"+a).value)});return c}
function buildBudOld(){fix();var ks=Object.keys(S.b.cat);$("bc").innerHTML=ks.map(function(k){return"<option>"+k+"</option>"}).join("");$("bcat").innerHTML=ks.map(function(k){return'<label for="bc_'+k+'">'+k+'</label><input id="bc_'+k+'" inputmode="numeric" value="'+moneyField(S.b.cat[k]||"")+'">'}).join("")}
function renderBud(){fix();var m=$("bm").value||iso(new Date()).slice(0,7),b=S.b,ks=Object.keys(b.cat),tot=Object.create(null),T=0;
var es=b.e.filter(function(x){return x.f.slice(0,7)==m});es.forEach(function(x){tot[x.c]=(tot[x.c]||0)+x.v;T+=x.v});Object.keys(tot).forEach(function(k){if(!Object.hasOwn(b.cat,k))ks.push(k)});
var mo=calc([m+"-01",m+"-31",30]),opening=openingBalance(m),rest=opening+mo.cashMovement;
const goal=b.goal||{},goalMinKm=Number(goal.minKm??S.s.meta??1000),goalMaxKm=Number(goal.maxKm??1600),goalMinHour=Number(goal.minHour??14000),goalMaxHour=Number(goal.maxHour??30000),kmShift=Number(goal.kmShift??88),hoursShift=Number(goal.hoursShift??6);
const workDays=Math.max(1,Number(S.s.dias)||26),fixedMonth=Number(S.s.fijos)||0,fixedDaily=fixedMonth/workDays;
const fuelDaily=kmShift/Math.max(1,Number(S.s.kmgal)||110)*(Number(S.s.galon)||0),maintenanceDaily=kmShift*(Number(S.s.mant)||0);
const rates=Object.values(S.s.com||{}).map(Number).filter(Number.isFinite),commissionPct=mo.ing>0?mo.com/mo.ing*100:rates.length?rates.reduce((sum,value)=>sum+value,0)/rates.length:15;
const targetMin=Math.max(goalMinKm*kmShift,goalMinHour*hoursShift),targetMax=Math.max(goalMaxKm*kmShift,goalMaxHour*hoursShift);
const commissionMin=targetMin*commissionPct/100,commissionMax=targetMax*commissionPct/100;
const dailyCosts=fixedDaily+fuelDaily+maintenanceDaily,netMin=targetMin-commissionMin-dailyCosts,netMax=targetMax-commissionMax-dailyCosts;
const budgetTotal=Object.values(b.cat).reduce((sum,value)=>sum+Number(value||0),0),exceeded=Math.max(0,T-budgetTotal),moneyInput=value=>moneyField(value);
$("bbal").innerHTML='<div class="budget-kpis"><div class="budget-kpi"><span>Presupuesto</span><b>'+cop(budgetTotal)+'</b></div><div class="budget-kpi"><span>Gastado</span><b>'+cop(T)+'</b></div><div class="budget-kpi"><span>Excedido</span><b class="'+(exceeded>0?"neg":"pos")+'">'+cop(exceeded)+'</b></div></div>'+
'<div class="budget-projection"><h3>Proyección automática de ingresos</h3>'+
row("Tarifa mínima por km",cop(goalMinKm))+row("Tarifa máxima por km",cop(goalMaxKm))+
row("Valor mínimo por hora",cop(goalMinHour))+row("Valor máximo por hora",cop(goalMaxHour))+
row("Km por jornada",kmShift.toLocaleString("es-CO")+" km")+row("Horas por jornada",hoursShift.toLocaleString("es-CO")+" h")+
row("Meta mínima diaria",cop(targetMin))+row("Meta máxima diaria",cop(targetMax))+
row("Meta mínima del mes",cop(targetMin*workDays))+row("Meta máxima del mes",cop(targetMax*workDays))+
row("Gastos fijos del mes",cop(fixedMonth))+row("Gastos fijos por jornada",cop(fixedDaily))+
row("Gasolina por jornada",cop(fuelDaily))+row("Mantenimiento por jornada",cop(maintenanceDaily))+
row("Comisión estimada · "+commissionPct.toLocaleString("es-CO",{maximumFractionDigits:1})+" %",cop(commissionMin)+" – "+cop(commissionMax))+
row("Disponible neto estimado por jornada",cop(netMin)+" – "+cop(netMax))+'</div>'+
'<details class="accordion budget-goals"><summary><h3>Configurar meta diaria</h3></summary><div class="budget-goal-fields">'+
'<label>Tarifa mínima por km<input data-pesos id="goal-min-km" inputmode="numeric" value="'+moneyInput(goalMinKm)+'"></label>'+
'<label>Tarifa máxima por km<input data-pesos id="goal-max-km" inputmode="numeric" value="'+moneyInput(goalMaxKm)+'"></label>'+
'<label>Valor mínimo por hora<input data-pesos id="goal-min-hour" inputmode="numeric" value="'+moneyInput(goalMinHour)+'"></label>'+
'<label>Valor máximo por hora<input data-pesos id="goal-max-hour" inputmode="numeric" value="'+moneyInput(goalMaxHour)+'"></label>'+
'<label>Km por jornada<input id="goal-km-shift" inputmode="decimal" value="'+String(kmShift).replace(".",",")+'"></label>'+
'<label>Horas por jornada<input id="goal-hours-shift" inputmode="decimal" value="'+String(hoursShift).replace(".",",")+'"></label>'+
'<button type="button" id="saveDailyGoal">Guardar metas</button></div></details>'+
'<div class="budget-bank-balance"><h3>Saldo del mes</h3>'+row("Saldo inicial",cop(opening))+row("Ingresos de moto menos comisiones y gastos pagados",cop(mo.cashMovement+T))+row("Gastos personales","− "+cop(T))+row("Disponible",cop(rest),rest>=0?"pos":"neg")+'</div>';
$("saveDailyGoal").onclick=function(){const values={minKm:money($("goal-min-km").value),maxKm:money($("goal-max-km").value),minHour:money($("goal-min-hour").value),maxHour:money($("goal-max-hour").value),kmShift:num($("goal-km-shift").value),hoursShift:num($("goal-hours-shift").value)};
if(Object.values(values).some(value=>!Number.isFinite(value)||value<=0)){msg("Completa las seis metas con valores mayores que cero");return}
if(values.maxKm<values.minKm||values.maxHour<values.minHour){msg("Los valores máximos deben ser iguales o mayores que los mínimos");return}
S.b.goal=values;save();renderBud();msg("Metas guardadas y presupuesto recalculado")};
$("configure-budget").onclick=function(){const editor=$("personal-categories");editor.open=true;editor.scrollIntoView({behavior:"smooth",block:"start"})};
var sv='<svg viewBox="0 0 42 42" width="170" height="170" role="img" aria-label="Gastos por categoría"><circle cx="21" cy="21" r="15.9155" fill="none" stroke="var(--line)" stroke-width="6"/>',off=25,lg="";
ks.forEach(function(k,i){var v=tot[k]||0;if(!v)return;var p=v/T*100;sv+='<circle cx="21" cy="21" r="15.9155" fill="none" stroke="'+COL[i%8]+'" stroke-width="6" stroke-dasharray="'+p+' '+(100-p)+'" stroke-dashoffset="'+off+'"/>';off-=p;lg+='<div class="kv"><span><i class="dot" style="background:'+COL[i%8]+'"></i>'+esc(k)+'</span><b>'+cop(v)+' · '+Math.round(p)+'%</b></div>'});
$("bdon").innerHTML=T?'<div style="text-align:center">'+sv+'</svg></div>'+lg:'<p class="mute">Registre un gasto personal para ver el gráfico.</p>';
var h="";ks.forEach(function(k,i){var bud=Object.hasOwn(b.cat,k)?b.cat[k]:0,sp=tot[k]||0;if(!bud&&!sp)return;var p=bud?Math.min(100,sp/bud*100):100,over=bud&&sp>bud;h+='<div style="margin:12px 0"><div class="kv" style="border:0;padding:0"><span>'+esc(k)+'</span><span class="'+(over?'neg':'')+'">'+cop(sp)+(bud?' de '+cop(bud):'')+'</span></div><div class="bar"><div style="width:'+p+'%;background:'+(over?'var(--neg)':COL[i%8])+'"></div></div></div>'});
$("bbars").innerHTML=h||'<p class="mute">Ponga un presupuesto por categoría abajo para ver el avance.</p>';
var bl=es.slice().sort(function(a,b){return a.f<b.f?1:a.f>b.f?-1:b.id-a.id});
$("bhist").innerHTML=bl.length?bl.slice(0,15).map(function(x){return'<div class="item"><div><div>'+esc(x.c)+' · '+cop(x.v)+'</div><div class="mute">'+dmy(x.f)+(x.n?' · '+esc(x.n):'')+'</div></div><button class="x" data-id="'+x.id+'" aria-label="Editar gasto personal">Editar</button></div>'}).join(""):'<p class="mute">Sin gastos personales en este mes.</p>'}
$("f").onchange=loadDay;fix();buildDay();loadDay();
$("bm").value=iso(new Date()).slice(0,7);$("bm").onchange=renderBud;
$("saveB").onclick=function(){Object.keys(S.b.cat).forEach(function(k){S.b.cat[k]=money($("bc_"+k).value)});save();renderBud();msg("Presupuesto guardado")};
var BK=[];
function buildBud(){fix();BK=Object.keys(S.b.cat);$("bcat").innerHTML=BK.map(function(k,i){var options='<option value="">Sin programar</option>';for(var day=1;day<=31;day++)options+='<option value="'+day+'"'+(Number(S.b.payDays[k])===day?' selected':'')+'>'+day+' de cada mes</option>';return'<details class="category-editor"><summary>'+esc(k)+'</summary><div class="category-editor-fields"><div class="category-editor-field"><label for="bn_'+i+'">Nombre</label><input id="bn_'+i+'" value="'+esc(k)+'" aria-label="Nombre"></div><div class="category-editor-field"><label for="ba_'+i+'">Presupuesto mensual</label><input data-pesos id="ba_'+i+'" inputmode="numeric" value="'+moneyField(S.b.cat[k]||"")+'" aria-label="Presupuesto de '+esc(k)+'"></div><div class="category-editor-field"><label for="pday_'+i+'">Día de pago</label><select id="pday_'+i+'" aria-label="Día de pago de '+esc(k)+'">'+options+'</select></div><button type="button" class="x" data-i="'+i+'" aria-label="Borrar '+esc(k)+'">Borrar</button></div></details>'}).join("")}
function applyBud(removed, added) {
  const rows = BK.map((previous, index) => ({
    previous,
    name: $("bn_" + index).value.trim() || previous,
    amount: money($("ba_" + index).value),
    day: Number($("pday_" + index).value) || 0,
  })).filter((entry, index) => index !== removed);
  if (added) rows.push({name:added, amount:0});
  if (new Set(rows.map(entry => entry.name)).size !== rows.length) {
    msg("Cada categoría debe tener un nombre distinto");
    return false;
  }
  const renames = new Map(rows.filter(entry => entry.previous).map(entry => [entry.previous, entry.name]));
  S.b.e.forEach(record => { record.c = renames.get(record.c) ?? record.c; });
  S.b.cat = Object.fromEntries(rows.map(entry => [entry.name, entry.amount]));
  S.b.payDays = Object.fromEntries(rows.filter(entry => entry.day > 0).map(entry => [entry.name, entry.day]));
  S.b.paidOutside = (S.b.paidOutside || []).map(payment => ({...payment,name:renames.get(payment.name) ?? payment.name}));
  return true;
}
function saveBudgetCategories(message) {
  save();
  buildBud();
  renderBud();
  renderGC();
  renderHist();
  msg(message);
}
$("saveB").onclick = () => { if (applyBud()) saveBudgetCategories("Cambios guardados"); };
$("badd").onclick = function() {
  const name = $("bnew").value.trim();
  if (!name) return msg("Escribe un nombre");
  if (!applyBud(undefined, name)) return;
  $("bnew").value = "";
  saveBudgetCategories("Categoría agregada");
};
$("bcat").onclick = function(event) {
  const button = event.target.closest("button[data-i]");
  if (button && applyBud(Number(button.dataset.i))) {
    saveBudgetCategories("Categoría quitada. Se conservó el historial.");
  }
};
var IP="hoy",COMP=["Aceite y filtro","Filtro de aire","Bujía","Llantas","Kit de arrastre","Pastillas","Freno trasero","Batería","Líquido de frenos","Suspensión","Rodamientos","Guayas","Otro"],DOCS=["SOAT","Tecnomecánica","Seguro"];
function rng(p,q){var t=new Date(),e=iso(t),a=new Date(t);if(p=="cus")return[$(q+"c1").value||e,$(q+"c2").value||e,1];if(p=="ant")return[iso(new Date(t.getFullYear(),t.getMonth()-1,1)),iso(new Date(t.getFullYear(),t.getMonth(),0)),1];if(p=="hoy")return[e,e,1];if(p=="semana"){const w=currentWeek(t);return[w.start,w.end,7]}if(p=="mes"){a.setDate(t.getDate()-29);return[iso(a),e,30]}return[iso(new Date(t.getFullYear(),t.getMonth(),1)),e,t.getDate()]}
function bump(k){if(k>(S.mo.km||0))S.mo.km=k}
function nextM(){var L={},r=[];S.m.forEach(function(x){if(x.int>0&&(!L[x.c]||x.km>=L[x.c].km))L[x.c]=x});Object.keys(L).forEach(function(c){var n=L[c].km+L[c].int;r.push({c:c,next:n,left:n-(S.mo.km||0)})});return r.sort(function(a,b){return a.left-b.left})}
function alertsOld(){var a=[],km=S.mo.km||0,t0=new Date(iso(new Date())).getTime();DOCS.forEach(function(d){var f=obligationDate(d);if(!f)return;var n=Math.round((new Date(f).getTime()-t0)/864e5);if(n<0)a.push(d+" vencido hace "+(-n)+" días");else if(n<=30)a.push(d+" vence en "+n+" días ("+dmy(f)+")")});nextM().forEach(function(x){if(km&&x.left<=300)a.push(x.c+(x.left<0?": pasado por "+(-x.left)+" km":": toca en "+x.left+" km"))});return a}
function renderIni(){var o=calc(rng(IP,"i")),s=S.s,t=new Date(),nh=o.h>0?o.neta/o.h:0,pk=o.km>0?o.neta/o.km:0,cost=o.comb+o.mant+o.gas+o.fijos,meta=s.meta||1000;
$("in").textContent=cop(o.neta);$("in").className="big "+(o.neta>=0?"pos":"neg");$("inv").textContent=o.ing>0?cop(pk)+" por km · "+cop(nh)+" por hora":"Aún no hay ingresos en este periodo";
$("imini").innerHTML=[["Ingreso bruto",cop(o.ing),(o.km>0?cop(o.ing/o.km):"—")+" por km<br>"+(o.h>0?cop(o.ing/o.h):"—")+" por hora"],["Ingreso neto",cop(o.ing-o.com),(o.km>0?cop((o.ing-o.com)/o.km):"—")+" por km<br>"+(o.h>0?cop((o.ing-o.com)/o.h):"—")+" por hora"],["Costos de operación",cop(cost),""],["Km y horas",Math.round(o.km)+" km<br>"+o.h.toLocaleString("es-CO",{maximumFractionDigits:1})+" h",""]].map(function(x){return'<div class="card tile"><div class="mute">'+x[0]+'</div><div class="num">'+x[1]+'</div>'+(x[2]?'<div class="mute sub">'+x[2]+'</div>':"")+'</div>'}).join("");
if(o.km>0){var tc=cost/o.km,ik=(o.ing-o.com)/o.km;$("imeta").innerHTML=row("Utilidad por km",cop(pk),pk>=meta?"pos":"neg")+row("Meta de utilidad",cop(meta))+row("Costo total por km",cop(tc))+row("Debe ingresar por km",cop(tc+meta))+row("Ingresa por km (después de comisión)",cop(ik),ik>=tc+meta?"pos":"neg")+'<div class="bar"><div style="width:'+Math.min(100,Math.max(0,pk/meta*100))+'%;background:'+(pk>=meta?"var(--pos)":"var(--neg)")+'"></div></div>'}else $("imeta").innerHTML='<p class="mute">Registre km para medir la meta.</p>';
var c=calc([iso(new Date(t.getFullYear(),t.getMonth(),1)),iso(t),1]),p=calc([iso(new Date(t.getFullYear(),t.getMonth()-1,1)),iso(new Date(t.getFullYear(),t.getMonth(),0)),1]);
$("icmp").innerHTML=row("Mes actual",cop(c.neta),c.neta>=0?"pos":"neg")+row("Mes anterior",cop(p.neta),p.neta>=0?"pos":"neg")+row("Diferencia",cop(c.neta-p.neta),c.neta>=p.neta?"pos":"neg");
var al=alerts();$("ialert").innerHTML=al.length?al.map(function(x){return'<div class="kv"><span class="'+(x.u?"neg":"")+'">'+esc(x.t)+'</span></div>'}).join(""):'<p class="mute">Sin alertas. Cargue sus documentos y mantenimientos en Mi moto.</p>';
var ym=iso(t).slice(0,7),gp=0;S.b.e.forEach(function(x){if(x.f.slice(0,7)==ym)gp+=x.v});var al2=calc(["0000-01-01","9999-12-31",1]),gen=al2.km*s.mant,us=0;S.m.forEach(function(x){us+=x.v});
$("icash").innerHTML=row("Neta del mes",cop(c.neta))+row("Gastos personales del mes","− "+cop(gp))+row("Le queda (estimado)",cop(c.disponible),c.neta-gp>=0?"pos":"neg")+row("Reserva generada",cop(gen))+row("Mantenimientos pagados","− "+cop(us))+row("Saldo del fondo",cop(gen-us),gen-us>=0?"pos":"neg")+'<p class="mute">La reserva es contable: no es plata guardada en una cuenta. La utilidad no es el saldo del banco.</p>'}
function renderMoto(){renderVehicles();var m=S.mo||{};$("mp").value=m.placa||"";$("ma").value=m.anio||"";$("mbrand").value=m.marca||"";$("mline").value=m.linea||"";$("mcc").value=m.cc||"";$("mreg").value=m.matricula||"";$("mdept").value=m.departamento||"";$("mval").value=moneyField(m.avaluo||"");$("mrate").value=String(m.tarifa||1.5).replace(".",",");$("mc").value=m.color||"";$("mk").value=m.km||"";$("vehicle-data-note").textContent="Datos de placa no se consultan automáticamente: RUNT solicita placa y documento del propietario. Ingresa los datos de tu tarjeta y confirma avalúo y vencimientos en fuentes oficiales.";DOCS.forEach(function(d){$("d_"+d).value=S.doc[d]||""});
var nx=nextM();$("mnext").innerHTML=nx.length?nx.map(function(x){return row(esc(x.c),"a los "+x.next+" km"+(m.km?(x.left>=0?" (faltan "+x.left+")":" (pasado "+(-x.left)+")"):""),m.km&&x.left<=300?"neg":"")}).join(""):'<p class="mute">Registre un mantenimiento con su intervalo en km para ver cuándo toca el siguiente.</p>';
var l=[];S.m.forEach(function(x){l.push({k:"m",id:x.id,f:x.f,a:esc(x.c)+" · "+cop(x.v),b:x.km+" km"+(x.n?" · "+esc(x.n):"")})});l.sort(function(a,b){return a.f<b.f?1:a.f>b.f?-1:b.id-a.id});
$("mhist").innerHTML=l.length?l.slice(0,15).map(function(x){return'<div class="item"><div><div>'+x.a+'</div><div class="mute">'+dmy(x.f)+" · "+x.b+'</div></div><button class="x" data-k="'+x.k+'" data-id="'+x.id+'" aria-label="Borrar registro">Borrar</button></div>'}).join(""):'<p class="mute">Sin registros de la moto todavía.</p>'}
$("mcmp").innerHTML=COMP.map(function(c){return"<option>"+c+"</option>"}).join("");$("mdocs").innerHTML=DOCS.map(function(d){return'<label for="d_'+d+'">'+d+' vence</label><input type="date" id="d_'+d+'">'}).join("");$("mf").value=iso(new Date());
$("ichips").onclick=function(e){var b=e.target.closest("button");if(!b)return;IP=b.dataset.p;$("icus").hidden=IP!="cus";[].forEach.call($("ichips").children,function(c){c.className=c==b?"":"sec"});renderIni();renderIni2()};
$("vehicle-select").onchange=function(){storeActiveVehicle();S.activeVehicleId=$("vehicle-select").value;all();save();msg("Vehículo cambiado")};$("add-vehicle").onclick=function(){var id="moto-"+Date.now();S.mo={};S.doc={};S.p27={};S.ov={};S.ohist=[];S.m=[];S.t=[];S.dp={};S.iv={};S.pc={};S.cx=[];S.activeVehicleId=id;S.vehicles.push(vehicleSnapshot(id));all();save();msg("Nueva moto agregada. Completa su ficha")};$("mfs").onclick=function(){S.mo={...S.mo,placa:$("mp").value.trim(),anio:$("ma").value.trim(),marca:$("mbrand").value.trim(),linea:$("mline").value.trim(),cc:num($("mcc").value),matricula:$("mreg").value,departamento:$("mdept").value,avaluo:money($("mval").value),tarifa:num($("mrate").value),color:$("mc").value.trim(),km:num($("mk").value)};save();all();msg("Ficha guardada y obligaciones recalculadas")};
$("mds").onclick=function(){DOCS.forEach(function(d){S.doc[d]=$("d_"+d).value});save();all();msg("Fechas guardadas")};
$("addM").onclick=function(){var v=money($("mv").value),k=num($("mkm").value);if(!v||!k){msg("Escriba el km y el valor");return}S.m.push({id:uid(),c:$("mcmp").value,f:$("mf").value||iso(new Date()),km:k,v:v,int:num($("mint").value),n:$("mn").value});bump(k);save();["mv","mkm","mint","mn"].forEach(function(i){$(i).value=""});all();msg("Mantenimiento guardado")};
$("mhist").onclick=function(e){var x=e.target.closest("button");if(!x)return;var id=+x.dataset.id;if(x.dataset.k=="m")S.m=S.m.filter(function(y){return y.id!=id});else{S.t=S.t.filter(function(y){return y.id!=id});S.g=S.g.filter(function(y){return y.id!=id})}save();all();msg("Registro borrado")};
$("csv").onclick=function(){var r=["fecha,app,ingreso,comision"];S.d.slice().sort(function(a,b){return a.f<b.f?-1:1}).forEach(function(x){r.push([x.f,x.app,x.ing,x.com==null?"":x.com].join(","))});r.push("","fecha,km,horas");Object.keys(S.k).sort().forEach(function(f){r.push([f,S.k[f].km,S.k[f].h].join(","))});var t=r.join("\n");try{navigator.clipboard.writeText(t).then(function(){msg("CSV copiado")},function(){$("imp").value=t;msg("Copie el texto del cuadro")})}catch(e){$("imp").value=t;msg("Copie el texto del cuadro")}};
function alerts(){var a=[],km=S.mo.km||0,t0=new Date(iso(new Date())).getTime(),up=[],lead=Number(S.remindDays)||30;DOCS.forEach(function(d){var f=S.doc[d];if(!f)return;var n=Math.round((new Date(f).getTime()-t0)/864e5);if(n<0)a.push({t:"📄 "+d+" vencido hace "+(-n)+" días",u:1});else if(n<=lead)a.push({t:"📄 "+d+" vence en "+n+" días ("+dmy(f)+")",u:1});else up.push({n:n,t:"📄 Próximo: "+d+" vence el "+dmy(f)+" (en "+n+" días)"})});var nx=nextM();nx.forEach(function(x){if(km&&x.left<=300)a.push({t:"🔧 "+x.c+(x.left<0?": pasado por "+(-x.left)+" km":": toca en "+x.left+" km"),u:1})});if(a.length)return a;up.sort(function(p,q){return p.n-q.n});if(up[0])a.push({t:up[0].t});if(nx[0])a.push({t:"🔧 Próximo: "+nx[0].c+" a los "+nx[0].next+" km"+(km?" (faltan "+nx[0].left+")":"")});return a}
function reserveLine(label, amount, detail) {
  return '<div class="kv reserve-line"><span>' + label + '</span><b class="reserve-amount">' +
    cop(amount) + '</b>' + (detail ? '<small class="mute">' + detail + '</small>' : "") + '</div>';
}
function evo() {
  const today = new Date();
  const days = Array.from({length:14}, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - 13 + index);
    const day = iso(date);
    return {day, net:calc([day, day, 1]).disponible};
  });
  const largest = Math.max(1, ...days.map(({net}) => Math.abs(net)));
  const hasLosses = days.some(({net}) => net < 0);
  const hasGains = days.some(({net}) => net > 0);
  const scale = hasLosses && hasGains ? "mixed" : hasLosses ? "losses" : "gains";
  const items = days.map(({day, net}) => {
    const fraction = Math.abs(net) / largest * 100;
    const bar = net === 0 ? "" : '<span class="daily-bar ' + (net < 0 ? "loss" : "gain") +
      '" style="--bar-width:' + fraction.toFixed(2) + '%"></span>';
    return '<li class="daily-row"><time datetime="' + day + '" aria-label="' + dmy(day) + '">' +
      fd(day) + '</time><div class="daily-track" aria-hidden="true">' + bar +
      '</div><b class="daily-value' + (net < 0 ? " neg" : "") + '">' + cop(net) + '</b></li>';
  }).join("");
  return '<div class="daily-head mute"><span>Fecha</span><span>Saldo disponible</span></div>' +
    '<ol class="daily-chart ' + scale + '" aria-label="Saldo diario después de gastos personales en COP">' + items + '</ol>';
}
function renderIni2(){$("ievo").innerHTML=evo();var o=calc(rng(IP,"i")),k=Object.keys(o.apps),T=0;k.forEach(function(n){T+=o.apps[n].ing-o.apps[n].com});$("iapp").innerHTML=k.length&&T>0?k.sort(function(a,b){return(o.apps[b].ing-o.apps[b].com)-(o.apps[a].ing-o.apps[a].com)}).map(function(n,i){var v=o.apps[n].ing-o.apps[n].com,p=Math.max(0,v/T*100);return'<div style="margin:10px 0"><div class="kv" style="border:0;padding:0"><span>'+n+'</span><span>'+cop(v)+' · '+Math.round(p)+'%</span></div><div class="bar"><div style="width:'+p+'%;background:'+COL[i%8]+'"></div></div></div>'}).join(""):'<p class="mute">Sin ingresos en este periodo.</p>'}
$("ic1").value=$("ic2").value=$("fc1").value=$("fc2").value=iso(new Date());bindDateRange("i", function(){renderIni();renderIni2()});
bindDateRange("f", renderRes);
function bindDateRange(prefix, render) {
  const start = $(prefix + "c1");
  const end = $(prefix + "c2");
  function update(changed, other) {
    if (start.value && end.value && start.value > end.value) other.value = changed.value;
    render();
    updateDateWeekday(start);
    updateDateWeekday(end);
  }
  start.onchange = () => update(start, end);
  end.onchange = () => update(end, start);
}
var _cf={},_cm={};
function getCom(){var c={},s=S.s;_cf={};_cm={};APPS.forEach(function(a){var m=$("cm_"+a).value,v=m==="fix"?money($("cp_"+a).value):num($("cp_"+a).value);_cm[a]=m;if(m=="fix"){_cf[a]=v;c[a]=(s.com&&s.com[a])||0}else{c[a]=v;_cf[a]=(s.cf&&s.cf[a])||0}});return c}
function renderCom(){var s=S.s;$("comis").innerHTML=APPS.map(function(a){var m=(s.cm&&s.cm[a])=="fix";return'<div><label for="cm_'+a+'">'+a+'</label><select id="cm_'+a+'" data-a="'+a+'"><option value="pct"'+(m?'':' selected')+'>Porcentaje (%)</option><option value="fix"'+(m?' selected':'')+'>Fijo por día (COP)</option></select><input '+(m?"data-pesos":"")+' id="cp_'+a+'" inputmode="decimal" aria-label="Valor de la comisión de '+a+'" style="margin-top:6px" value="'+(m?cop((s.cf&&s.cf[a])||0):String((s.com&&s.com[a])||0).replace(".",","))+'"></div>'}).join("")}
$("comis").onchange=function(e){var t=e.target;if(!t.dataset||!t.dataset.a)return;var a=t.dataset.a,s=S.s;const field=$("cp_"+a), fixed=t.value==="fix";field.toggleAttribute("data-pesos",fixed);field.value=fixed?cop((s.cf&&s.cf[a])||0):String((s.com&&s.com[a])||0).replace(".",",")};
var MC=["Mantenimiento","Repuestos","Aceite","Llantas","Kit de arrastre","Frenos"];
var IV0={"Aceite de motor":{km:2000},"Filtro de aceite":{km:2000},"Filtro de aire":{km:6000},"Bujía":{km:8000},"Lubricación de cadena":{km:500},"Kit de arrastre":{km:20000},"Aceite de suspensión":{km:15000},"Líquido de frenos":{mes:12}};
var BASEC=["Aceite de motor","Filtro de aceite","Filtro de aire","Bujía","Lubricación de cadena","Kit de arrastre","Pastillas de freno","Disco de freno","Líquido de frenos","Llantas","Batería","Sistema eléctrico","Suspensión delantera","Aceite de suspensión","Luces","Revisión general","Limpieza y lubricación"];
function cnt(o){return(o.d||[]).length+(o.g||[]).length+(o.m||[]).length+(o.t||[]).length+((o.b&&o.b.e)||[]).length}
function comps(){var a=Array.from(new Set(BASEC.concat(S.cx||[],Object.keys(S.pc||{}))));S.m.forEach(function(x){if(a.indexOf(x.c)<0)a.push(x.c)});return a}
function ivOf(c){var v=S.iv[c]||IV0[c]||{};return{km:v.km||0,mes:v.mes||0}}
function copyT(t){try{navigator.clipboard.writeText(t).then(function(){msg("Copiado")},function(){$("imp").value=t;msg("Copie el texto del cuadro")})}catch(e){$("imp").value=t;msg("Copie el texto del cuadro")}}
function cdel(b,fn){if(b.dataset.c){b.dataset.c="";fn();return}b.dataset.c="1";var o=b.textContent;b.textContent="¿Seguro?";setTimeout(function(){b.dataset.c="";b.textContent=o},3000)}
function showTab(t){[].forEach.call(document.querySelectorAll(".sec-tab"),function(c){c.className="sec-tab"+(c.id=="t-"+t?" on":"")});var h=(t=="bud"||t=="set")?"ini":t;[].forEach.call(document.querySelectorAll("nav button"),function(c){c.className=c.dataset.t==h?"on":""});window.scrollTo(0,0)}
let profileReturnTab = "ini";
let profileReturnToMenu = false;
let mastShortcutReturnTab = "ini";
document.addEventListener("click",function(e){
  var close=e.target.closest(".profile-subview-close");
  if(close){showTab(profileReturnTab);$("profile-menu").open=profileReturnToMenu;return}
  var b=e.target.closest(".go");
  if(b){
    var mastShortcut=b.closest(".mast-actions")&&["mot","bud","set"].indexOf(b.dataset.go)>-1;
    if(mastShortcut){
      var activeShortcutTab=Array.prototype.slice.call(document.querySelectorAll(".sec-tab.on")).find(function(c){return c.getClientRects().length>0}),activeShortcutId=activeShortcutTab?activeShortcutTab.id.slice(2):"ini";
      if(activeShortcutId===b.dataset.go){
        var returnTab=mastShortcutReturnTab;
        mastShortcutReturnTab="ini";
        $("profile-menu").open=false;
        showTab(returnTab===b.dataset.go?"ini":returnTab);
        return;
      }
      mastShortcutReturnTab=activeShortcutId;
    }
    if(b.closest(".profile-links")){
      var active=document.querySelector(".sec-tab.on");
      profileReturnTab=active?active.id.slice(2):"ini";
      profileReturnToMenu=true;
    }
    $("profile-menu").open=false;
    showTab(b.dataset.go);
  }
});
function nextM(){var L={},r=[],km=S.mo.km||0,t0=new Date(iso(new Date())).getTime();S.m.forEach(function(x){if(!L[x.c]||x.km>=L[x.c].km)L[x.c]=x});Object.keys(L).forEach(function(c){var x=L[c],iv=ivOf(c),ik=x.int>0?x.int:iv.km,im=x.mes>0?x.mes:iv.mes;if(!ik&&!im)return;var o={c:c,last:x.f,lastKm:x.km};if(ik){o.next=x.km+ik;o.left=o.next-km}if(im){var d=new Date(x.f);d.setMonth(d.getMonth()+im);o.nd=iso(d);o.dleft=Math.round((d.getTime()-t0)/864e5)}o.urg=!!((ik&&km&&o.left<=300)||(im&&o.dleft<=30));o.ord=ik?o.left:99999;r.push(o)});return r.sort(function(a,b){return a.ord-b.ord})}
function alerts(){var a=[],km=S.mo.km||0,t0=new Date(iso(new Date())).getTime(),up=[],lead=Number(S.remindDays)||30;DOCS.forEach(function(d){var f=S.doc[d];if(!f)return;var n=Math.round((new Date(f).getTime()-t0)/864e5);if(n<0)a.push({t:"📄 "+d+" vencido hace "+(-n)+" días",u:1});else if(n<=lead)a.push({t:"📄 "+d+" vence en "+n+" días ("+dmy(f)+")",u:1});else up.push({n:n,t:"📄 Próximo: "+d+" vence el "+dmy(f)+" (en "+n+" días)"})});
var nx=nextM();nx.forEach(function(x){if(x.urg){var m=[];if(x.next!=null&&km&&x.left<=300)m.push(x.left<0?"pasado por "+(-x.left)+" km":"toca en "+x.left+" km");if(x.nd&&x.dleft<=30)m.push(x.dleft<0?"vencido hace "+(-x.dleft)+" días":"vence en "+x.dleft+" días");a.push({t:"🔧 "+x.c+": "+m.join(" · "),u:1})}});
var ym=iso(new Date()).slice(0,7),sp={};S.b.e.forEach(function(x){if(x.f.slice(0,7)==ym)sp[x.c]=(sp[x.c]||0)+x.v});Object.keys(S.b.cat).forEach(function(k){var b=S.b.cat[k];if(b>0&&(sp[k]||0)>=b*.9)a.push({t:"💰 "+k+": "+Math.round((sp[k]||0)/b*100)+"% del presupuesto",u:1})});
if(a.length)return a;up.sort(function(p,q){return p.n-q.n});if(up[0])a.push({t:up[0].t});if(nx[0])a.push({t:"🔧 Próximo: "+nx[0].c+(nx[0].next!=null?" a los "+nx[0].next+" km"+(km?" (faltan "+nx[0].left+")":""):" el "+dmy(nx[0].nd))});return a}
function renderMoto2(){var cs=comps(),o="";cs.forEach(function(c){o+="<option>"+esc(c)+"</option>"});["mcmp","pcc"].forEach(function(id){var v=$(id).value;$(id).innerHTML=o;if(cs.indexOf(v)>-1)$(id).value=v});
renderParts();
var nx=nextM(),km=S.mo.km||0,mn=0,mx=0,ok=0;
$("mnext").innerHTML=nx.length?nx.map(function(x){var p=S.pc[x.c],pr="Sin información de precios";if(p&&(p.rmin||p.rmax||p.lmin||p.lmax)){var a=(p.rmin||0)+(p.lmin||0),b=(p.rmax||0)+(p.lmax||0);pr=cop(a)+" – "+cop(b);mn+=a;mx+=b;ok=1}var w=[];if(x.next!=null)w.push("a los "+x.next+" km"+(km?(x.left>=0?" (faltan "+x.left+")":" (pasado "+(-x.left)+")"):""));if(x.nd)w.push(dmy(x.nd)+" ("+(x.dleft>=0?"en "+x.dleft+" días":"vencido")+")");return'<div class="kv"><span>'+esc(x.c)+'<div class="mute">Último: '+dmy(x.last)+' · '+x.lastKm+' km<br>Estimado: '+pr+'</div></span><b class="'+(x.urg?"neg":"")+'">'+w.join("<br>")+'</b></div>'}).join("")+(ok?'<p class="mute">Estimado de los listados: '+cop(mn)+' – '+cop(mx)+'. No afecta la ganancia hasta que lo registre como pagado.</p>':""):'<p class="mute">Registre un mantenimiento para ver cuándo toca el siguiente.</p>'}
$("histI").onclick=function(e){var b=e.target.closest("button");if(!b)return;if(b.dataset.a=="e"){$("f").value=b.dataset.f;loadDay();window.scrollTo(0,0);msg("Jornada cargada: edite y guarde");return}var id=+b.dataset.id;cdel(b,function(){S.d=S.d.filter(function(y){return y.id!=id});save();all();msg("Registro borrado")})};
$("addM").onclick=function(){var v=money($("mv").value),k=num($("mkm").value);if(!v||!k){msg("Escriba el km y el valor");return}var id=uid(),f=$("mf").value||iso(new Date()),c=$("mcmp").value,ik=num($("mint").value),im=num($("mmes").value),pg=$("mpag").checked;S.m.push({id:id,c:c,f:f,km:k,v:v,int:ik,mes:im,n:$("mn").value,g:pg?1:0});if(pg)S.g.push({id:id,f:f,c:maintenanceExpenseCategory(),v:v,km:k,d:c,m:1});S.iv[c]={km:ik||ivOf(c).km,mes:im||ivOf(c).mes};bump(k);save();["mv","mkm","mint","mmes","mn"].forEach(function(i){$(i).value=""});all();msg("Mantenimiento guardado")};
$("mcmp").onchange=function(){var v=ivOf($("mcmp").value);$("mint").value=v.km||"";$("mmes").value=v.mes||""};
$("mhist").onclick=function(e){var x=e.target.closest("button");if(!x)return;var id=+x.dataset.id,k=x.dataset.k;cdel(x,function(){if(k=="m"){S.m=S.m.filter(function(y){return y.id!=id});S.g=S.g.filter(function(y){return!(y.id==id&&y.m)})}else{S.t=S.t.filter(function(y){return y.id!=id});S.g=S.g.filter(function(y){return!(y.id==id&&y.t)})}save();all();msg("Registro y gasto relacionado borrados")})};
function partDescription(name, quote) {
  return quote.desc ?? (name === "Aceite de motor" ? "Suzuki Ecstar 9000 10W-40" : "");
}

function quoteRange(min, max) {
  if (min && max) return min === max ? cop(min) : cop(min) + " – " + cop(max);
  if (min) return "Desde " + cop(min);
  if (max) return "Hasta " + cop(max);
  return "Sin cotización";
}

function renderParts() {
  const names = Object.keys(S.pc);
  $("parts-list").innerHTML = names.length ? names.map(name => {
    const quote = S.pc[name] || {};
    const description = partDescription(name, quote);
    const labor = quote.lmin || quote.lmax
      ? '<div class="kv mute"><span>Mano de obra</span><b>' + quoteRange(quote.lmin, quote.lmax) + '</b></div>'
      : "";
    return '<article class="part-quote"><h3>' + esc(name) + '</h3>' +
      (description ? '<p class="mute">' + esc(description) + '</p>' : "") +
      '<div class="kv"><span>Repuesto</span><b>' + quoteRange(quote.rmin, quote.rmax) + '</b></div>' + labor +
      '<button type="button" class="sec part-edit" data-part="' + esc(name) + '">Editar</button></article>';
  }).join("") : '<p class="mute">Agrega una cotización para ver aquí el repuesto y su rango de precio.</p>';
}

function loadPartQuote() {
  const name = $("pcc").value;
  const quote = S.pc[name] || {};
  $("pdesc").value = partDescription(name, quote);
  $("pr1").value = moneyField(quote.rmin || "");
  $("pr2").value = moneyField(quote.rmax || "");
  $("pl1").value = moneyField(quote.lmin || "");
  $("pl2").value = moneyField(quote.lmax || "");
}

$("parts-list").onclick = function(event) {
  const button = event.target.closest("button[data-part]");
  if (!button) return;
  const editor = document.querySelector(".part-editor");
  editor.open = true;
  $("pcc").value = button.dataset.part;
  loadPartQuote();
  $("pdesc").focus();
};
$("pcc").onchange = loadPartQuote;
$("addP").onclick = function() {
  const quote = {
    desc: $("pdesc").value.trim(),
    rmin: money($("pr1").value),
    rmax: money($("pr2").value),
    lmin: money($("pl1").value),
    lmax: money($("pl2").value),
  };
  if ((quote.rmax && quote.rmin > quote.rmax) || (quote.lmax && quote.lmin > quote.lmax)) {
    msg("El precio mínimo debe ser menor o igual al máximo");
    return;
  }
  const name = $("pcc").value;
  if (!name) return;
  S.pc = {...S.pc, [name]:quote};
  save();
  all();
  document.querySelector(".part-editor").open = false;
  msg("Cotización guardada");
};
$("mca").onclick=function(){var n=$("mcn").value.trim();if(!n||comps().indexOf(n)>-1){msg("Escriba un nombre nuevo");return}S.cx.push(n);$("mcn").value="";save();all();$("pcc").value=n;loadPartQuote();msg("Componente agregado")};
$("csv").onclick=function(){var r=["tipo,fecha,categoria_o_app,valor,comision_o_km,descripcion"];S.d.forEach(function(x){r.push(["ingreso",x.f,x.app,x.ing,x.com==null?"":x.com,""].join(","))});S.g.forEach(function(x){r.push(["gasto",x.f,x.c,x.v,x.km||"",String(x.d||"").replace(/,/g," ")].join(","))});S.b.e.forEach(function(x){r.push(["gasto_personal",x.f,x.c,x.v,"",String(x.n||"").replace(/,/g," ")].join(","))});Object.keys(S.k).sort().forEach(function(f){r.push(["jornada",f,"km_horas",S.k[f].km,S.k[f].h,""].join(","))});Object.keys(S.x).sort().forEach(function(f){r.push(["extras",f,"bonos_propinas_otros",S.x[f].bon+S.x[f].prop+S.x[f].otr,"",""].join(","))});copyT(r.join("\n"))};
$("bk").onclick=function(){var t="";try{t=localStorage.getItem(K+"_bak")||""}catch(e){}if(!t){msg("No hay respaldo inicial");return}copyT(t)};
var TT={ini:"Inicio",reg:"Ingresos",gas:"Gastos",res:"Finanzas",mot:"Mi moto",mas:"Más",bud:"Presupuesto",set:"Ajustes"};
function setTtl(t){$("ttl").textContent=(TT[t]||"Cuentas de moto").toLocaleUpperCase("es-CO")}
function showTab(t){[].forEach.call(document.querySelectorAll(".sec-tab"),function(c){c.className="sec-tab"+(c.id=="t-"+t?" on":"")});var h=(t=="bud"||t=="set")?"mas":t;[].forEach.call(document.querySelectorAll("nav button"),function(c){c.className=c.dataset.t==h?"on":""});setTtl(t);refreshDateWeekdays();window.scrollTo(0,0)}
document.querySelector("nav").addEventListener("click",function(e){var b=e.target.closest("button[data-t]");if(!b)return;showTab(b.dataset.t);setTtl(b.dataset.t)});
function syncApps(){APPS=["Didi","Picap","Uber","Yango","inDrive"].concat(S.ax||[])}
function cn(n){return new Intl.NumberFormat("es-CO",{maximumFractionDigits:0}).format(Math.round(n||0))}
function buildDay() {
  const fields = APPS.map(name => ({id:"i_" + name, name})).concat({id:"xp", name:"Propinas"});
  $("approws").innerHTML = fields.map(({id, name}) =>
    '<label class="income-field"><span>' + esc(name) + '</span><input id="' + esc(id) +
    '" data-pesos inputmode="numeric" placeholder="$0"></label>').join("");
}
function updateDayValue() {
  const total = Array.from($("approws").querySelectorAll("input")).reduce((sum, input) => sum + money(input.value), 0);
  $("day-value").textContent = cop(total);
}
$("approws").oninput = updateDayValue;
function loadDay(){var f=$("f").value,k=S.k[f]||{},lk=0,lh=0,xx=S.x[f]||{};S.d.forEach(function(x){if(x.f==f&&!x.day){lk+=x.km;lh+=x.h}});APPS.forEach(function(a){var t=0;S.d.forEach(function(x){if(x.f==f&&x.app==a)t+=x.ing});$("i_"+a).value=moneyField(t||"")});$("km").value=k.km||lk||"";$("h").value=(k.h||lh)?String(k.h||lh).replace(".",","):"";$("xp").value=moneyField((xx.bon||0)+(xx.prop||0)+(xx.otr||0)||"");updateDayValue()}
$("addD").onclick=function(){var f=$("f").value||iso(new Date()),rows=[];APPS.forEach(function(a){var v=money($("i_"+a).value);if(!v)return;var old=S.d.filter(function(x){return x.f==f&&x.app==a}),si=0,sc=0,ac=old.length>0;old.forEach(function(x){si+=x.ing;if(x.com==null)ac=false;else sc+=x.com});rows.push({id:uid(),f:f,app:a,ing:v,com:(ac&&si==v)?sc:null,km:0,h:0,day:1})});if(!rows.length){msg("Escriba lo ganado en al menos una app");return}S.d=S.d.filter(function(x){return x.f!=f}).concat(rows);S.k[f]={km:num($("km").value),h:num($("h").value)};S.x[f]={bon:0,prop:money($("xp").value),otr:0};save();all();msg("Jornada guardada")};
function renderJ(){var fs=[];S.d.forEach(function(x){if(fs.indexOf(x.f)<0)fs.push(x.f)});fs.sort().reverse();if(!fs.length){$("histI").innerHTML='<p class="mute">Sin jornadas registradas.</p>';return}
var T={b:0,p:0,c:0,n:0,k:0,h:0},h='<div class="tbl"><table class="jt"><tr><th>Fecha</th><th>Bruto</th><th>Prop.</th><th>Com.</th><th>Neto</th><th>Km</th><th>H</th><th></th></tr>';
fs.forEach(function(f){var o=calc([f,f,1]),xx=S.x[f]||{},p=(xx.bon||0)+(xx.prop||0)+(xx.otr||0),b=o.ing-p,n=o.ing-o.com;T.b+=b;T.p+=p;T.c+=o.com;T.n+=n;T.k+=o.km;T.h+=o.h;h+='<tr><td>'+f.slice(8)+'/'+f.slice(5,7)+'/'+f.slice(2,4)+'</td><td>'+cn(b)+'</td><td>'+cn(p)+'</td><td>'+cn(o.com)+'</td><td>'+cn(n)+'</td><td>'+Math.round(o.km)+'</td><td>'+Math.round(o.h)+'</td><td><button class="x ic" data-a="e" data-f="'+f+'" aria-label="Editar jornada">✏️</button><button class="x ic" data-f="'+f+'" aria-label="Borrar jornada">🗑️</button></td></tr>'});
$("histI").innerHTML=h+'<tr class="tot"><td>Total</td><td>'+cn(T.b)+'</td><td>'+cn(T.p)+'</td><td>'+cn(T.c)+'</td><td>'+cn(T.n)+'</td><td>'+Math.round(T.k)+'</td><td>'+Math.round(T.h)+'</td><td></td></tr></table></div><p class="mute">Valores en COP. Prop. = propinas, Com. = comisiones, Neto = bruto + propinas − comisiones.'+'</p>'}
$("histI").onclick=function(e){var b=e.target.closest("button");if(!b)return;var f=b.dataset.f;if(b.dataset.a=="e"){$("f").value=f;loadDay();window.scrollTo(0,0);msg("Jornada cargada: edite y guarde");return}cdel(b,function(){S.d=S.d.filter(function(y){return y.f!=f});delete S.k[f];delete S.x[f];save();all();msg("Jornada borrada")})};
function renderAx(){$("apl").innerHTML=(S.ax||[]).map(function(a){var u=S.d.some(function(x){return x.app==a});return'<div class="item"><span>'+esc(a)+'</span>'+(u?'<span class="mute">con registros</span>':'<button class="x" data-a="'+esc(a)+'">Borrar</button>')+'</div>'}).join("")}
$("apa").onclick=function(){var n=$("apn").value.replace(/["'<>&]/g,"").trim();if(!n||APPS.indexOf(n)>-1){msg("Escriba un nombre nuevo");return}if(!S.ax)S.ax=[];S.ax.push(n);if(S.s.com)S.s.com[n]=S.s.com[n]||0;$("apn").value="";save();syncApps();buildDay();loadDay();all();msg("Aplicación agregada")};
$("apl").onclick=function(e){var b=e.target.closest("button");if(!b)return;var n=b.dataset.a;cdel(b,function(){S.ax=S.ax.filter(function(x){return x!=n});save();syncApps();buildDay();loadDay();all();msg("Aplicación borrada")})};
var DS=["Domingo","Lunes","Martes","Miércoles","Jueves","Viernes","Sábado"];
function weekdayIndex(date) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day).getDay();
}
function fd(f) {
  if (!f) return "";
  const [year, month, day] = f.split("-");
  return DS[weekdayIndex(f)] + " | " + day + " - " + month + " - " + year.slice(2);
}

function updateDateWeekday(input) {
  const hint = $(input.id + "-weekday");
  if (!hint) return;
  hint.textContent = input.value ? fd(input.value) : "Elegir fecha";
}
function setupDateWeekdays() {
  document.querySelectorAll('input[type="date"]').forEach(input => {
    const hint = document.createElement("small");
    hint.className = "mute date-weekday";
    hint.id = input.id + "-weekday";
    const box = document.createElement("span");
    box.className = "date-box";
    input.before(box);
    box.append(input, hint);
    updateDateWeekday(input);
    input.addEventListener("click", () => {
      try { input.showPicker?.(); } catch { /* The native control handles the tap. */ }
    });
    input.setAttribute("aria-describedby", hint.id);
    input.addEventListener("input", () => updateDateWeekday(input));
    input.addEventListener("change", () => updateDateWeekday(input));
  });
}
function refreshDateWeekdays() {
  document.querySelectorAll('input[type="date"]').forEach(updateDateWeekday);
}
function dmy(f){return fd(f)}
function renderOb(){var b=S.ob||{};$("ob1").value=b.soat||"";$("ob2").value=b.tec||"";$("ob3").value=b.imp||"";var t=(b.soat||0)+(b.tec||0)+(b.imp||0);$("obt").innerHTML=row("Provisión mensual",cop(t/12))+'<p class="mute">Si ya incluyó estos valores en los gastos fijos mensuales de Ajustes, no los repita aquí: se contarían dos veces.</p>'}
$("obs").onclick=function(){S.ob={soat:money($("ob1").value),tec:money($("ob2").value),imp:money($("ob3").value)};save();all();msg("Valores guardados")};
function renderIni(){
updateWeekLabels();
const period=rng(IP,"i"),o=calc(period),now=new Date(),today=iso(now),month=today.slice(0,7);
const monthTotals=calc([month+"-01",today,1]),todayTotals=calc([today,today,1]);
const accumulated=openingBalance(month)+monthTotals.cashMovement-todayTotals.cashMovement;
const available=accumulated+todayTotals.cashMovement;
$("balance-before").textContent=cop(accumulated);
$("balance-today").textContent=cop(todayTotals.cashMovement);
$("in").textContent=cop(available);
$("in").className="big balance-value "+(available>=0?"pos":"neg");
renderWallet(available);
renderPaymentPlan();
if (!$("opening-editor").open) refreshOpening();
const inPeriod=date=>date>=period[0]&&date<=period[1];
const motorcycle=(S.g||[]).filter(record=>inPeriod(record.f)).reduce((total,record)=>total+Number(record.v||0),0);
const personal=(S.b?.e||[]).filter(record=>inPeriod(record.f)).reduce((total,record)=>total+Number(record.v||0),0);
const expenses=motorcycle+personal+o.com;
const incomePerHour=o.h>0?cop(o.ing/o.h):"—";
const incomePerKm=o.km>0?cop(o.ing/o.km):"—";

$("imini").innerHTML=
'<article class="card tile summary-tile summary-income"><h3>Ingreso bruto</h3><div class="num">'+cop(o.ing)+'</div><div class="summary-detail positive">✓ '+incomePerHour+' / h</div><div class="summary-detail highlight">● '+incomePerKm+' / km</div></article>'+
'<article class="card tile summary-tile summary-expenses"><h3>Gastos</h3><div class="num">'+cop(expenses)+'</div><div class="expense-breakdown"><div><span>Moto</span><b>'+cop(motorcycle)+'</b></div><div><span>Pers.</span><b>'+cop(personal)+'</b></div><div><span>Com.</span><b>'+cop(o.com)+'</b></div></div><button type="button" class="go summary-link" data-go="gas">Ver movimientos</button></article>'+
'<article class="card tile summary-tile summary-shift"><h3>Jornada</h3><div class="num">'+Math.round(o.km)+' km<br>'+o.h.toLocaleString("es-CO",{maximumFractionDigits:1})+' h</div></article>';
const maintenance=(S.g||[]).filter(record=>inPeriod(record.f)&&motoGroup(record.c)==="maintenance").reduce((total,record)=>total+Number(record.v||0),0);
$("operating-summary").innerHTML='<div class="tbl"><table class="operating-table"><thead><tr><th>Concepto</th><th>Gastado</th><th>Reserva est.</th></tr></thead><tbody><tr><th scope="row">Gasolina</th><td>'+cop(o.gs)+'</td><td>'+cop(o.eg)+'</td></tr><tr><th scope="row">Mantenimiento</th><td>'+cop(maintenance)+'</td><td>'+cop(o.em)+'</td></tr></tbody></table></div>';
var c=monthTotals,p=calc([iso(new Date(now.getFullYear(),now.getMonth()-1,1)),iso(new Date(now.getFullYear(),now.getMonth(),0)),1]);
$("icmp").innerHTML=row("Mes actual",cop(c.neta),c.neta>=0?"pos":"neg")+row("Mes anterior",cop(p.neta),p.neta>=0?"pos":"neg")+row("Diferencia",cop(c.neta-p.neta),c.neta>=p.neta?"pos":"neg");
$("ialert").innerHTML=oblAlerts()
}
function paymentDate(month,day){var p=month.split("-").map(Number),last=new Date(p[0],p[1],0).getDate();return iso(new Date(p[0],p[1]-1,Math.min(day,last)))}
function remainingBudgetPayment(name,month){if((S.b.paidOutside||[]).some(function(x){return x.name===name&&x.month===month}))return 0;var today=iso(new Date()),spent=(S.b.e||[]).reduce(function(total,x){return total+(x.c===name&&x.f.slice(0,7)===month&&x.f<=today?Number(x.v)||0:0)},0);return Math.max(0,(Number(S.b.cat[name])||0)-spent)}
function renderPaymentPlan(){
  var today=iso(new Date()),base=new Date(today+"T00:00:00"),horizon=iso(new Date(base.getFullYear(),base.getMonth(),base.getDate()+14)),month=today.slice(0,7),nextMonth=iso(new Date(base.getFullYear(),base.getMonth()+1,1)).slice(0,7),payments=[];
  Object.keys(S.b.payDays||{}).forEach(function(name){var day=Number(S.b.payDays[name]);if(!day)return;[month,nextMonth].forEach(function(m){var date=paymentDate(m,day);if(date>horizon||(date<today&&m!==month))return;var manuallyPaid=(S.b.paidOutside||[]).some(function(x){return x.name===name&&x.month===m}),amount=remainingBudgetPayment(name,m),paid=manuallyPaid||(Number(S.b.cat[name])>0&&amount===0);payments.push({name:name,month:m,date:date,amount:amount,paid:paid})})});
  payments.sort(function(a,b){return a.date.localeCompare(b.date)||a.name.localeCompare(b.name,"es")});
  var due=payments.filter(function(x){return!x.paid}),paid=payments.filter(function(x){return x.paid}),total=due.reduce(function(sum,x){return sum+x.amount},0);
  if(!payments.length){$("payment-plan-list").innerHTML='<p class="mute">No tienes pagos programados en estas fechas. Asígnales un día desde “Configurar días de pago”.</p>';return}
  function entry(x,checked){var diff=Math.round((Date.parse(x.date+"T00:00:00")-Date.parse(today+"T00:00:00"))/864e5),status=diff<0?"Venció hace "+(-diff)+(diff===-1?" día":" días"):diff===0?"Vence hoy":"Vence en "+diff+(diff===1?" día":" días");return'<div class="payment-plan-entry'+(diff<0&&!checked?" overdue":"")+'"><div class="payment-plan-entry-top"><b>'+esc(x.name)+'</b><strong>'+(x.amount?cop(x.amount):"Sin monto asignado")+'</strong></div><div class="payment-plan-entry-bottom"><span>'+esc(fd(x.date))+' · '+status+'</span><label class="payment-check"><input type="checkbox" data-payment-name="'+esc(x.name)+'" data-payment-month="'+x.month+'"'+(checked?" checked":"")+'> Pagado</label></div></div>'}
  $("payment-plan-list").innerHTML='<div class="payment-plan-list">'+due.map(function(x){return entry(x,false)}).join("")+'</div><div class="payment-plan-total"><span>Pendiente en la lista</span><b>'+cop(total)+'</b></div>'+(paid.length?'<details class="payment-plan-paid"><summary>Pagos cubiertos ('+paid.length+')</summary><div class="payment-plan-list">'+paid.map(function(x){return entry(x,true)}).join("")+'</div></details>':"");
}
$("payment-plan-list").onchange=function(event){var input=event.target.closest("input[data-payment-name]");if(!input)return;var name=input.dataset.paymentName,month=input.dataset.paymentMonth,paid=(S.b.paidOutside||[]).filter(function(x){return x.name!==name||x.month!==month});if(input.checked)paid.push({name:name,month:month});S.b.paidOutside=paid;save();renderPaymentPlan();msg(input.checked?"Pago marcado como pagado":"Pago devuelto a pendientes")};
$("payment-plan-settings").onclick=function(){showTab("bud");var editor=$("personal-categories");editor.open=true;editor.scrollIntoView({behavior:"smooth",block:"start"})};
function renderWeekdayProfit(period) {
  const hoursByDate = new Map();
  for (const entry of S.d) {
    if (entry.f < period[0] || entry.f > period[1]) continue;
    const hours = hoursByDate.get(entry.f) ?? Number(S.k?.[entry.f]?.h || 0);
    hoursByDate.set(entry.f, hours + Number(entry.h || 0));
  }
  const groups = Array.from({length:7}, () => new Set());
  for (const [date, hours] of hoursByDate) {
    if (hours > 0) groups[(weekdayIndex(date) + 6) % 7].add(date);
  }
  const rows = groups.map((dates, index) => {
    const net = dates.size ? calc(period, dates) : null;
    const rate = net ? cop(net.neta / net.h) : "—";
    return '<tr><th scope="row">' + DS[(index+1)%7] + '</th><td>' + dates.size +
      '</td><td>' + rate + '</td></tr>';
  });
  $("weekday-profit").innerHTML = hoursByDate.size && groups.some(group=>group.size)
    ? '<div class="tbl"><table><thead><tr><th>Día</th><th>Jornadas</th><th>Utilidad/h</th></tr></thead><tbody>' +
      rows.join("") + '</tbody></table></div><p class="mute">Utilidad de las jornadas con horas registradas ÷ horas trabajadas.</p>'
    : '<p class="mute">Sin jornadas con horas registradas en este período.</p>';
}
function renderRes(){updateWeekLabels();const period=range();renderWeekdayProfit(period);var o=calc(period),s=S.s,km=o.km,h=o.h,op=o.comb+o.mant+o.gas+o.fijos,pk=function(x){return km>0?cop(x/km):"—"};
const share = new Intl.NumberFormat("es-CO", {style:"percent", maximumFractionDigits:1});
function amountShare(amount, cost = false) {
  const value = (cost ? "− " : "") + cop(amount);
  return value + (o.ing > 0 ? ' <small class="gross-share">' + share.format(amount / o.ing) + '</small>' : "");
}
$("kv").innerHTML = '<p class="mute">' + (o.ing > 0 ? 'Porcentaje del ingreso bruto del período.' : 'Sin ingreso bruto en este período para calcular porcentajes.') + '</p>' +
  row("Ingreso bruto (con propinas)", amountShare(o.ing)) +
  row("Comisiones de las apps", amountShare(o.com, true)) +
  row("Ingresos después de comisiones", cop(o.ing - o.com)) +
  row("Gasolina" + (s.gmode === "real" ? " (registrada)" : " (calculada)"), amountShare(o.comb, true)) +
  row(s.mmode === "real" ? "Mantenimiento (registrado)" : "Desgaste de la moto (calculado)", amountShare(o.mant, true)) +
  Object.keys(o.cats).map(k => row(esc(k), amountShare(o.cats[k], true))).join("") +
  row("Gastos fijos" + (s.fmode === "real" ? " (registrados)" : " (prorrateados)"), amountShare(o.fijos, true)) +
  row("Utilidad neta de la moto", amountShare(o.neta), o.neta >= 0 ? "pos" : "neg") +
  row("Gastos personales", "− " + cop(o.personal)) +
  row("Resultado del período", cop(o.disponible), o.disponible >= 0 ? "pos" : "neg");
$("frent").innerHTML=row("Ingreso bruto por km",pk(o.ing))+row("Comisión por km",pk(o.com))+row("Gasolina por km",pk(o.comb))+row("Mantenimiento por km",pk(o.mant))+row("Costo operativo total por km",pk(op))+row("Ganancia neta por km",km>0?cop(o.neta/km):"—",o.neta>=0?"pos":"neg")+row("Ganancia neta por hora",h>0?cop(o.neta/h):"—",o.neta>=0?"pos":"neg")+row("Costo total por jornada",o.dias>0?cop((op+o.com)/o.dias):"—")+row("Km · horas · jornadas",Math.round(km)+" · "+h.toFixed(1).replace(".",",")+" · "+o.dias);
var cs=[["Comisiones",o.com],["Gasolina",o.comb],[s.mmode=="real"?"Mantenimiento":"Desgaste",o.mant]].concat(Object.keys(o.cats).map(function(k){return[k,o.cats[k]]})).concat([["Gastos fijos",o.fijos]]).filter(function(x){return x[1]>0}),TC=0;cs.forEach(function(x){TC+=x[1]});cs.sort(function(a,b){return b[1]-a[1]});
$("fcat").innerHTML=cs.length?cs.map(function(x,i){var q=x[1]/TC*100;return'<div style="margin:10px 0"><div class="kv" style="border:0;padding:0"><span>'+esc(x[0])+'</span><span>'+cop(x[1])+' · '+Math.round(q)+'%</span></div><div class="bar"><div style="width:'+q+'%;background:'+COL[i%8]+'"></div></div></div>'}).join(""):'<p class="mute">Sin costos en este periodo.</p>';
const motoReserve = o.em + o.ob;
const totalReserve = o.eg + motoReserve;
$("fnota").innerHTML =

  reserveLine("⛽ Para gasolina", o.eg, "Ya registrada: " + cop(o.gs)) +
  reserveLine("🏍️ Para guardar de la moto", motoReserve, "Reserva de mant. " + cop(o.em) + "<br>Obligaciones " + cop(o.ob)) +
  reserveLine("Total para separar", totalReserve, km > 0 ? cop(totalReserve / km) + " por km" : "");
var ks=Object.keys(o.apps).sort(function(a,b){return(o.apps[b].ing-o.apps[b].com)-(o.apps[a].ing-o.apps[a].com)});
$("apps").innerHTML=ks.length?'<table><tr><th>App</th><th>Ingreso</th><th>Comisión</th><th>Neto</th></tr>'+ks.map(function(n){var a=o.apps[n];return'<tr><td>'+esc(n)+'</td><td>'+cop(a.ing)+'</td><td>'+cop(a.com)+'</td><td>'+cop(a.ing-a.com)+'</td></tr>'}).join("")+'</table>':'<p class="mute">Sin ingresos en este período.</p>'}
function renderJ(){
  var from=$("journey-from").value,to=$("journey-to").value,fs=[];
  S.d.forEach(function(x){if(x.f&&(!from||x.f>=from)&&(!to||x.f<=to)&&fs.indexOf(x.f)<0)fs.push(x.f)});
  fs.sort().reverse();
  if(!fs.length){$("histI").innerHTML='<p class="mute">'+(S.d.length?'No hay jornadas en este rango. Pulsa “Ver todo” para consultar el historial completo.':'Sin jornadas registradas.')+'</p>';return}
  var T={ing:0,com:0,cost:0,net:0,personal:0,available:0,k:0,h:0};
  fs.forEach(function(f){var o=calc([f,f,1]),cost=o.com+o.comb+o.mant+o.gas+o.fijos;T.ing+=o.ing;T.com+=o.com;T.cost+=cost;T.net+=o.neta;T.personal+=o.personal;T.available+=o.disponible;T.k+=o.km;T.h+=o.h});
  var h='<div class="journey-summary"><span>Jornadas: <b>'+fs.length+'</b></span><span>Ganancia neta: <b>'+cop(T.net)+'</b></span><span>Disponible tras gastos personales: <b>'+cop(T.available)+'</b></span><span>Km: <b>'+Math.round(T.k)+'</b></span><span>Horas: <b>'+T.h.toLocaleString("es-CO",{maximumFractionDigits:1})+'</b></span></div><div class="journey-table-wrap"><table class="jt"><thead><tr><th>Fecha</th><th>Ingreso bruto</th><th>Comisión</th><th>Costos moto</th><th>Ganancia neta</th><th>Gasto personal</th><th>Disponible</th><th>Km</th><th>Horas</th><th></th></tr></thead><tbody>';
  fs.forEach(function(f){var o=calc([f,f,1]),cost=o.com+o.comb+o.mant+o.gas+o.fijos;h+='<tr><td>'+fd(f)+'</td><td>'+cop(o.ing)+'</td><td>'+cop(o.com)+'</td><td>'+cop(cost)+'</td><td>'+cop(o.neta)+'</td><td>'+cop(o.personal)+'</td><td>'+cop(o.disponible)+'</td><td>'+Math.round(o.km)+'</td><td>'+o.h.toLocaleString("es-CO",{maximumFractionDigits:1})+'</td><td><button class="x ic" data-a="e" data-f="'+f+'" aria-label="Editar jornada">✏️</button><button class="x ic" data-f="'+f+'" aria-label="Borrar jornada">🗑️</button></td></tr>'});
  h+='<tr class="tot"><td>Total</td><td>'+cop(T.ing)+'</td><td>'+cop(T.com)+'</td><td>'+cop(T.cost)+'</td><td>'+cop(T.net)+'</td><td>'+cop(T.personal)+'</td><td>'+cop(T.available)+'</td><td>'+Math.round(T.k)+'</td><td>'+T.h.toLocaleString("es-CO",{maximumFractionDigits:1})+'</td><td></td></tr></tbody></table></div><p class="mute">Se muestran todas las jornadas guardadas en el rango. Los costos estimados siguen tus ajustes; el gasto personal se resta para calcular el disponible.</p>';
  $("histI").innerHTML=h;
}
$("journey-from").onchange=function(){if($("journey-to").value&&this.value>$("journey-to").value)$("journey-to").value=this.value;renderJ()};
$("journey-to").onchange=function(){if($("journey-from").value&&this.value<$("journey-from").value)$("journey-from").value=this.value;renderJ()};
$("journey-clear").onclick=function(){$("journey-from").value="";$("journey-to").value="";renderJ()};
var OBL=["SOAT","Tecnomecánica","Impuesto vehicular","Seguro"],OK={"SOAT":"soat","Tecnomecánica":"tec","Impuesto vehicular":"imp","Seguro":"seg"};
function dd(d){return Math.round((new Date(d).getTime()-new Date(iso(new Date())).getTime())/864e5)}
function addYearsISO(day, years){const [y,m,d]=day.split("-").map(Number),target=y+years,last=new Date(target,m,0).getDate();return target+"-"+String(m).padStart(2,"0")+"-"+String(Math.min(d,last)).padStart(2,"0")}
function obligationDate(name){if(S.doc[name])return S.doc[name];if(name!=="Tecnomecánica"||!S.mo?.matricula)return"";let due=addYearsISO(S.mo.matricula,2),today=iso(new Date()),guard=0;while(due<today&&guard++<80)due=addYearsISO(due,1);return due}
function soatReference(){if(new Date().getFullYear()!==2026)return null;const cc=Number(S.mo?.cc)||0;if(!cc)return null;return cc<100?256200:cc<=200?343300:761400}
function taxReference(){if(new Date().getFullYear()!==2026)return null;const m=S.mo||{},cc=Number(m.cc)||0,base=Number(m.avaluo)||0,rate=num(m.tarifa||1.5);if(!cc)return null;if(cc<=125)return 0;if(!base||!rate)return null;return Math.round(base*rate/100)}
function oblList(){var r=[];OBL.forEach(function(n){var d=obligationDate(n);if(!d)return;var k=OK[n],v=projectedValue(k);r.push({n:n,d:d,days:dd(d),v:v})});return r.sort(function(x,y){return x.days-y.days})}
function oblAlerts(){var l=oblList().slice(0,3),services=nextM().filter(function(x){return x.urg}).slice(0,3),T=0,h=l.map(function(x){T+=x.v;return'<div class="al"><div class="alh"><b>'+esc(obligationLabel(x.n))+'</b><span class="'+(x.days<=30?"neg":"")+'">'+(x.days<0?"Vencida hace "+(-x.days)+(x.days==-1?" día":" días"):x.days==0?"Vence hoy":x.days==1?"Falta 1 día":"Faltan "+x.days+" días")+'</span></div><div class="mute">Vence: '+fd(x.d)+'</div><div>A pagar: <b>'+(x.v>0?cop(x.v):"sin valor")+'</b></div></div>'}).join("");h+=services.map(function(x){var status=[];if(x.left!=null&&S.mo.km)status.push(x.left<0?"Pasado por "+(-x.left)+" km":"Toca en "+x.left+" km");if(x.dleft!=null)status.push(x.dleft<0?"Vencido hace "+(-x.dleft)+" días":x.dleft===0?"Toca hoy":"Toca en "+x.dleft+" días");return'<div class="al"><div class="alh"><b>🔧 '+esc(x.c)+'</b><span class="neg">'+status.join(" · ")+'</span></div><div class="mute">Último servicio: '+fd(x.last)+' · '+x.lastKm+' km</div></div>'}).join("");if(!h)return'<p class="mute">Sin vencimientos próximos. Registra mantenimientos en Mi moto para activar recordatorios.</p>';return h+(T?'<div class="kv"><span>Reserva para obligaciones</span><b>'+cop(T)+'</b></div>':'')+'<button type="button" class="go sec" data-go="mot">Revisar Mi moto</button>'}
function obligationLabel(name){return name==="Tecnomecánica"?"Tecno":name}
function projectedValue(key) { const manual=S.ov?.[key];if(manual!=null&&Number(manual)>0)return Number(manual);if(key==="soat"){const q=soatReference();if(q!=null)return q}if(key==="imp"){const q=taxReference();if(q!=null)return q}return S.p27?.[key] ?? S.ob?.[key] ?? 0; }
function loadOb() {
  const name=$("obn").value;
  $("obv").value=obligationDate(name) || "";
  $("obb").value=cop(projectedValue(OK[name]));
  updateDateWeekday($("obv"));
}
function renderOb() {
  $("ob-remind").value=String(S.remindDays||30);
  const selected=$("obn").value || OBL[0];
  $("obn").replaceChildren(...OBL.map(name=>new Option(obligationLabel(name),name)));
  $("obn").value=selected;
  loadOb();
  $("obl").innerHTML=OBL.map(name=>{const due=obligationDate(name),hint=name==="Tecnomecánica"&&!S.doc[name]&&due?" · estimada por matrícula":"";return '<div class="al">'+row(obligationLabel(name),cop(projectedValue(OK[name])))+
    '<small class="mute">'+(due?'Vence el '+fd(due)+hint:'Sin vencimiento registrado')+'</small></div>'}).join("");
  const cc=Number(S.mo?.cc)||0,soat=soatReference(),tax=taxReference();
  $("ob-help").innerHTML='<b>Referencias para 2026</b><p class="mute">'+(soat!=null?'SOAT para '+cc+' cc: '+cop(projectedValue("soat"))+' según tarifa oficial por cilindraje. ':'Ingresa el cilindraje en la ficha para calcular el SOAT 2026. ')+(cc>0&&cc<=125?'Hasta 125 cc no causa impuesto vehicular nacional; pueden aplicar derechos locales. ':cc>125?(tax!=null?'Impuesto 2026 estimado: '+cop(tax)+' con el avalúo y tarifa digitados. ':'Ingresa avalúo oficial y tarifa de Hacienda para estimar el impuesto. '):'')+'La tecnomecánica no tiene un precio único por modelo: cambia según el CDA y la antigüedad. En 2026 toma como referencia aproximada $207.836–$247.290; registra el valor exacto que cotice tu CDA. La RTM inicial se estima a los 2 años de matrícula y luego anual; confirma el vencimiento en RUNT. SOAT: tarifa oficial publicada por la Superintendencia Financiera; vigencia de referencia 2026.</p>';
  $("obt").innerHTML=row("Total proyectado",cop(OBL.reduce((sum,name)=>sum+projectedValue(OK[name]),0)))+'<p class="mute">La suma combina tarifa SOAT 2026 y valores manuales o estimados. Confirma impuesto, fecha RTM y seguros en sus fuentes oficiales.</p>';
  const history=S.ohist||[];$("ob-history").innerHTML=history.length?history.slice().reverse().slice(0,12).map(x=>'<div class="item"><div><b>'+esc(x.name)+'</b><div class="mute">'+fd(x.at)+' · vence '+(x.due?fd(x.due):'sin fecha')+' · '+cop(x.value)+'</div></div></div>').join(''):'<p class="mute">Al guardar nuevas fechas o valores, aquí quedará el historial de renovación por moto.</p>';
}
function toggleObEditor(open) {
  $("ob-editor").hidden=!open;
  $("edit-ob").setAttribute("aria-expanded",String(open));
  if(open) { loadOb(); $("obn").focus(); }
}
$("edit-ob").onclick=()=>toggleObEditor($("ob-editor").hidden);
$("obn").onchange=loadOb; $("ob-remind").onchange=()=>{S.remindDays=Number($("ob-remind").value)||30;save();all();msg("Aviso actualizado")};
$("obs").onclick=()=>{
  const name=$("obn").value;
  const due=$("obv").value,value=money($("obb").value),key=OK[name],previousDate=S.doc[name]||"",previousValue=projectedValue(key);
  if(due!==previousDate||value!==previousValue){if(!Array.isArray(S.ohist))S.ohist=[];S.ohist.push({name:name,at:iso(new Date()),due:due,value:value,previousDue:previousDate,previousValue:previousValue})}
  S.doc[name]=due;
  if(!S.ov)S.ov={};S.ov[key]=value;
  save(); all(); toggleObEditor(false); msg("Obligación guardada");
};
buildBud();
document.querySelector("nav").onclick=function(e){var b=e.target.closest("button");if(!b)return;
  [].forEach.call(document.querySelectorAll("nav button"),function(c){c.className=c==b?"on":""});
  [].forEach.call(document.querySelectorAll(".sec-tab"),function(c){c.className="sec-tab"+(c.id=="t-"+b.dataset.t?" on":"")});
  window.scrollTo(0,0)};
$("exp").onclick=function(){var t=JSON.stringify(S);
  try{navigator.clipboard.writeText(t).then(function(){msg("Datos copiados")},function(){$("imp").value=t;msg("Copie el texto del cuadro")})}catch(e){$("imp").value=t;msg("Copie el texto del cuadro")}};
$("impb").onclick=function(){try{var n=JSON.parse($("imp").value);if(n&&n.s&&n.d&&n.g){if(!window._rc){window._rc=1;msg("Toque Restaurar otra vez para reemplazar sus datos actuales");setTimeout(function(){window._rc=0},6000);return}window._rc=0;S=n;fix();syncApps();save();buildBud();buildDay();loadDay();all();loadPartQuote();msg("Datos restaurados")}else msg("La copia no es válida")}catch(e){msg("La copia no es válida")}};

