/* Main application domain: financial state, finance adapters, renderers, vehicle records, payments and delegated navigation. See docs/REFERENCIA_CODIGO.md for the complete selector/function/component catalog. */
const portable = document.documentElement.hasAttribute("data-portable");
var K=portable ? "cuentasmoto-portatil-" + document.documentElement.dataset.portable : "cuentasmoto1",S=null,settingsMigrated=false;
// The hosted app never renders legacy storage directly: cloud.js migrates
// its owner's scope before anything is displayed. Each portable copy is isolated.
let _raw=null;
if(portable) {
  try{_raw=localStorage.getItem(K);if(_raw&&!localStorage.getItem(K+"_bak"))localStorage.setItem(K+"_bak",_raw);S=JSON.parse(_raw)}catch(e){}
}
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
function save(){storeActiveVehicle();S.ts=Date.now();return queueSave()}
function commitEdit(before) {
  if(save()!==false)return true;
  S=before;
  msg("No se guardó. Revisa el espacio del navegador y vuelve a intentar.");
  return false;
}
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
function parseCOP(value, allowNegative=false){
  const raw=String(value??"").trim().replace(/\s/g,"");
  if(!raw)return 0;
  if(!/^-?\$?(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(raw)||(!allowNegative&&raw.startsWith("-")))return null;
  const n=Number(raw.replace(/[$.]/g,""));
  return Number.isSafeInteger(n)?n:null;
}
function money(v){return parseCOP(v)??0}
function parseMeasure(v){
  const t=String(v??"").trim();if(!t)return 0;
  if(!/^\d+(?:[.,]\d+)?$/.test(t))return null;
  const n=Number(t.replace(",","."));return Number.isFinite(n)&&n>=0?n:null;
}
function civilSerial(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value||""))return NaN;
  const [y,m,d]=value.split("-").map(Number),ms=Date.UTC(y,m-1,d);
  return new Date(ms).toISOString().slice(0,10)===value?ms:NaN;
}
function addCivilMonths(value,months){
  if(!Number.isFinite(civilSerial(value))||!Number.isInteger(months))return "";
  const [y,m,d]=value.split("-").map(Number),end=new Date(Date.UTC(y,m-1+months+1,0)).getUTCDate();
  return new Date(Date.UTC(y,m-1+months,Math.min(d,end))).toISOString().slice(0,10);
}
const {journeyCommissionRule,savedJourneyCommissionRule,journeyCommissionChoice,commissionUnderRule,reserveBreakdown}=MotoFinance;
function num(v){return parseFloat(String(v).replace(",","."))||0}
var msgTimer;function msg(t){var m=$("msg");m.textContent=t;m.className="show";clearTimeout(msgTimer);msgTimer=setTimeout(function(){m.className=""},2600)}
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
  return { start: iso(monday), end: iso(sunday), number, year: thursday.getUTCFullYear() };
}
function updateWeekLabels() {
  const week = currentWeek();
  document.querySelectorAll('button[data-p="semana"]').forEach(button => {
    button.textContent = "Semana " + week.number;
    button.title = dmy(week.start) + " a " + dmy(week.end);
  });
}
// Connect the independent finance module to the app's active vehicle and date filters.
function calc(rr, dates) {
  return MotoFinance.calculatePeriod(S, rr||range(), {dates,expenseGroup:motoGroup,obligationValue:projectedValue});
}
function openingBalance(month) {
  return MotoFinance.calculateOpeningBalance(S.openingBalances,month,iso,
    (start,end)=>calc([start,end,1]).cashMovement);
}
function row(a,b,c){return'<div class="kv"><span>'+a+'</span><b'+(c?' class="'+c+'"':'')+'>'+b+'</b></div>'}
function renderSet(){var s=S.s;$("sg").value=moneyField(s.galon);$("sk").value=String(s.kmgal).replace(".",",");$("sm").value=moneyField(s.mant);$("sf").value=moneyField(s.fijos);$("sd").value=s.dias||20;$("smeta").value=moneyField(s.meta||1000);$("sfm").value=s.fmode||"real";$("sgm").value=s.gmode||"calc";$("smm").value=s.mmode||"calc";
  $("cpk").textContent="Costo variable actual: "+cop(s.kmgal>0?s.galon/s.kmgal+s.mant:0)+" por km. Tu tarifa por kilómetro debe superar este costo."}
function all(){fix();updateWeekLabels();renderHist();renderRes();renderSet();renderBud();renderGC();renderIni();renderIni2();renderMoto();renderMoto2();renderCom();renderJ();renderAx();renderOb();refreshDateWeekdays();updateJourneySaveState()}
$("f").value=iso(new Date());
function saveSettings(area){
  const invalid=(id,text)=>{$(id).focus();msg(text);};
  const updates={};
  if(area==="costs"){
    const galon=parseCOP($("sg").value),kmgal=parseMeasure($("sk").value),mant=parseCOP($("sm").value),fijos=parseCOP($("sf").value);
    if(galon===null)return invalid("sg","Escribe el precio del galón en pesos positivos o cero.");
    if(!kmgal||kmgal<=0)return invalid("sk","El rendimiento debe ser mayor que cero km por galón.");
    if(mant===null)return invalid("sm","Escribe el costo de desgaste en pesos positivos o cero.");
    if(fijos===null)return invalid("sf","Escribe los costos fijos en pesos positivos o cero.");
    Object.assign(updates,{galon,kmgal,mant,fijos,fmode:$("sfm").value,gmode:$("sgm").value,mmode:$("smm").value});
  } else if(area==="goals"){
    const dias=parseMeasure($("sd").value),meta=parseCOP($("smeta").value);
    if(!Number.isInteger(dias)||dias<1||dias>31)return invalid("sd","Escribe entre 1 y 31 días de trabajo.");
    if(!meta)return invalid("smeta","Escribe una tarifa mínima mayor que cero.");
    Object.assign(updates,{dias,meta});
  } else if(area==="commissions"){
    for(const name of APPS){
      const field="cp_"+name,fixed=$("cm_"+name).value==="fix";
      const rate=fixed?parseCOP($(field).value):parseMeasure($(field).value);
      if(rate===null||(!fixed&&rate>100))return invalid(field,fixed?"Escribe la comisión fija en pesos positivos o cero.":"La comisión porcentual debe estar entre 0 y 100.");
    }
    Object.assign(updates,{com:getCom(),cf:_cf,cm:_cm});
  } else return;
  const before=structuredClone(S);
  Object.assign(S.s,updates);
  if(!commitEdit(before))return;
  all();msg("Ajustes guardados");
}
$("saveS").onclick=()=>saveSettings("costs");
$("save-goals").onclick=()=>saveSettings("goals");
$("save-commissions").onclick=()=>saveSettings("commissions");
$("chips").onclick=function(e){var b=e.target.closest("button");if(!b)return;P=b.dataset.p;$("fcus").hidden=P!="cus";
  [].forEach.call($("chips").children,function(c){c.classList.toggle("sec",c!==b);c.setAttribute("aria-pressed",String(c===b))});renderRes()};
var APPS=["Didi","Picap","Uber","Yango","inDrive"];var COL=["#1b4fd8","#0b7d56","#e08a00","#c23b2e","#7a4fd0","#0097a7","#b0408a","#7d8a96"];
function esc(t){return String(t).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function fix(){if(!S.d)S.d=[];if(!S.profile)S.profile={};if(!S.k)S.k={};var journeyDays=new Set(S.d.map(function(x){return x.f}));Object.keys(S.k).forEach(function(f){if(!journeyDays.has(f))delete S.k[f]});if(!S.gc)S.gc=["Gasolina","Mantenimiento","Parqueadero","Peajes","Comida","Multa","Repuestos","Otro"];S.s.gmode=S.s.gmode||"calc";if(!S.v3){S.v3=1;Object.assign(S.s,{galon:16500,kmgal:110,mant:130,fijos:0,dias:20,meta:1000})}if(!S.mo)S.mo={};if(!S.m)S.m=[];if(!S.t)S.t=[];if(!S.doc)S.doc={};if(!S.x)S.x={};if(!S.v5){S.v5=1;S.s.gmode="real";S.s.mmode="real";S.s.fmode="real";if(S.gc&&S.gc.indexOf("Gastos fijos")<0)S.gc.push("Gastos fijos")}if(!S.ax)S.ax=[];if(!S.ob)S.ob={soat:0,tec:0,imp:0};if(!S.dp)S.dp={};if(!S.p27)S.p27={soat:S.ob.soat||0,tec:S.ob.tec||0,imp:S.ob.imp||0,seg:S.ob.seg||0};if(S.ob.seg==null)S.ob.seg=0;syncApps();if(!S.iv)S.iv={};if(!S.pc)S.pc={};if(!S.cx)S.cx=[];if(!S.v6){S.v6=1;["Repuestos","Aceite","Llantas","Kit de arrastre","Frenos","Lavadas"].forEach(function(c){if(S.gc.indexOf(c)<0)S.gc.push(c)})}if(!S.v7){S.v7=1;S.s.fijos=0;S.s.dias=20;settingsMigrated=true}Object.keys(S.x).forEach(function(f){if(!journeyDays.has(f))delete S.x[f]});S.s.mmode=S.s.mmode||"calc";if(!S.s.com)S.s.com={Didi:15,Picap:15,Uber:15,Yango:15,inDrive:15};if(!S.b)S.b={cat:{Arriendo:0,Servicios:0,Mercado:0,Comida:0,Transporte:0,Salud:0,Ocio:0,Otros:0},e:[]};if(!S.b.payDays)S.b.payDays={};if(!S.b.payStarts)S.b.payStarts={};for(const name of Object.keys(S.b.payDays))if(!Object.hasOwn(S.b.payStarts,name))Object.defineProperty(S.b.payStarts,name,{value:iso(new Date()).slice(0,7),enumerable:true,writable:true,configurable:true});if(!S.b.paidOutside)S.b.paidOutside=[];if(!S.v4){S.v4=1;["Deudas","Parqueadero","Plan","SOAT y tecnomecánica"].forEach(function(c){if(!(c in S.b.cat))S.b.cat[c]=0})}ensureVehicles()}
function dailyGoalProjection(month, monthStats) {
  return MotoFinance.calculateDailyGoal(S, APPS, monthStats||calc([month+"-01",month+"-31",30]));
}
function renderBud(){fix();var m=$("bm").value||iso(new Date()).slice(0,7),b=S.b,ks=Object.keys(b.cat),tot=Object.create(null),T=0;
const today=iso(new Date()), current=today.slice(0,7), futureMonth=m>current;
const es=b.e.filter(x=>x.f.slice(0,7)===m), futurePersonal=es.filter(x=>x.f>today).reduce((sum,x)=>sum+x.v,0);
es.filter(x=>x.f<=today).forEach(function(x){tot[x.c]=(tot[x.c]||0)+x.v;T+=x.v});Object.keys(tot).forEach(function(k){if(!Object.hasOwn(b.cat,k))ks.push(k)});
const actual=calc([m+"-01",m===current?today:m+"-31",30],futureMonth?new Set():null);
const fullMonth=calc([m+"-01",m+"-31",30]),opening=openingBalance(m),rest=opening+actual.cashMovement,projectedBalance=opening+fullMonth.cashMovement;
const projection=dailyGoalProjection(m,actual);
const goalMinKm=projection.goalMinKm,goalMaxKm=projection.goalMaxKm,goalMinHour=projection.goalMinHour,goalMaxHour=projection.goalMaxHour,kmShift=projection.kmShift,hoursShift=projection.hoursShift;
const budgetTotal=projection.budgetTotal,workDays=projection.workDays,fixedMonth=projection.fixedMonth,fixedDaily=projection.fixedDaily;
const fuelPerKm=projection.fuelPerKm,maintenancePerKm=projection.maintenancePerKm,commissionPct=projection.commissionPct;
const requiredKm=projection.requiredKm,minimumKmShift=projection.minimumKmShift,fuelDaily=projection.fuelDaily,maintenanceDaily=projection.maintenanceDaily;
const targetMin=projection.targetMin,targetMax=projection.targetMax,commissionMin=projection.commissionMin,commissionMax=projection.commissionMax,dailyCosts=projection.dailyCosts,netMin=projection.netMin,netMax=projection.netMax;
const remaining=budgetTotal-T,overBudget=remaining<0,moneyInput=value=>moneyField(value);
$("bbal").innerHTML='<div class="budget-kpis"><div class="budget-kpi metric-card"><span>Presupuesto</span><b>'+cop(budgetTotal)+'</b></div><div class="budget-kpi metric-card"><span>Gastado</span><b>'+cop(T)+'</b></div><div class="budget-kpi metric-card budget-state '+(overBudget?'is-over':'is-available')+'"><span>'+(overBudget?'Excedido':'Por gastar')+'</span><b class="'+(overBudget?"neg":"pos")+'">'+cop(Math.abs(remaining))+'</b></div></div>'+
(futurePersonal?'<p class="mute">Gastos personales con fecha futura: '+cop(futurePersonal)+'. No descontados de Gastado.</p>':"")+
'<div class="budget-projection"><h3>Proyección automática de ingresos</h3>'+
row("Tarifa mínima por km",cop(goalMinKm))+row("Tarifa máxima por km",cop(goalMaxKm))+
row("Valor mínimo por hora",cop(goalMinHour))+row("Valor máximo por hora",cop(goalMaxHour))+
row("Km mínimos para cubrir gastos",!projection.commissionKnown?"Por calcular":requiredKm==null?"No viable con la tarifa mínima":""+requiredKm.toLocaleString("es-CO")+" km")+row("Km configurados por jornada",kmShift.toLocaleString("es-CO")+" km")+row("Horas por jornada",hoursShift.toLocaleString("es-CO")+" h")+
row("Meta mínima diaria",cop(targetMin))+row("Meta máxima diaria",cop(targetMax))+
row("Meta mínima del mes",cop(targetMin*workDays))+row("Meta máxima del mes",cop(targetMax*workDays))+
row("Gastos fijos del mes (suma de presupuestos)",cop(fixedMonth))+row("Gastos fijos por jornada",cop(fixedDaily))+
row("Gasolina por jornada",cop(fuelDaily))+row("Mantenimiento por jornada",cop(maintenanceDaily))+
row(esc(projection.commissionLabel)+(!projection.commissionKnown?"":projection.isFixed?" por jornada":" · "+commissionPct.toLocaleString("es-CO",{maximumFractionDigits:1})+" %"),!projection.commissionKnown?"Por calcular":commissionMin===commissionMax?cop(commissionMin):cop(commissionMin)+" – "+cop(commissionMax))+
(!projection.app?'<p class="mute">Si trabajas con una tarifa fija, elige esa plataforma en Configurar meta diaria para que se descuente en pesos.</p>':"")+
row("Disponible neto estimado por jornada",projection.commissionKnown?cop(Math.min(netMin,netMax))+" – "+cop(Math.max(netMin,netMax)):"Por calcular")+'</div>'+
'<details class="accordion budget-goals"><summary data-icon="settings"><h3>Configurar meta diaria</h3></summary><div class="budget-goal-fields">'+
'<label>Tarifa mínima por km<input data-pesos id="goal-min-km" inputmode="numeric" value="'+moneyInput(goalMinKm)+'"></label>'+
'<label>Tarifa máxima por km<input data-pesos id="goal-max-km" inputmode="numeric" value="'+moneyInput(goalMaxKm)+'"></label>'+
'<label>Valor mínimo por hora<input data-pesos id="goal-min-hour" inputmode="numeric" value="'+moneyInput(goalMinHour)+'"></label>'+
'<label>Valor máximo por hora<input data-pesos id="goal-max-hour" inputmode="numeric" value="'+moneyInput(goalMaxHour)+'"></label>'+
'<label>Km por jornada<input id="goal-km-shift" inputmode="decimal" value="'+String(kmShift).replace(".",",")+'"></label>'+
'<label>Horas por jornada<input id="goal-hours-shift" inputmode="decimal" value="'+String(hoursShift).replace(".",",")+'"></label>'+
'<label>Días trabajados al mes<input id="goal-work-days" inputmode="numeric" min="1" max="31" value="'+workDays+'"></label>'+
 '<label>Plataforma para calcular la comisión<select id="goal-app"><option value="">Automática (estimación)</option>'+APPS.map(name=>'<option value="'+esc(name)+'"'+(name===projection.app?' selected':'')+'>'+esc(name)+'</option>').join("")+'</select></label>'+
'<button type="button" id="saveDailyGoal" data-icon="check">Guardar metas</button></div></details>'+
'<div class="budget-bank-balance"><h3>'+ (futureMonth?"Saldo proyectado del mes":"Caja del mes") +'</h3>'+
row(futureMonth?"Saldo inicial proyectado":"Saldo inicial",cop(opening))+
(!futureMonth ? row("Ingresos de moto menos comisiones y gastos de moto",cop(actual.cashMovement+T))+row("Gastos personales registrados al corte","− "+cop(T))+row(m===current?"Caja al día":"Caja al cierre del mes",cop(rest),rest>=0?"pos":"neg") : "")+
((futureMonth||projectedBalance!==rest)?row("Caja proyectada con movimientos ya fechados",cop(projectedBalance),projectedBalance>=0?"pos":"neg")+'<p class="mute">Incluye movimientos registrados con fecha futura; no son pagos realizados ni se incluyen automáticamente las obligaciones aún sin registro.</p>':"")+'</div>';
$("saveDailyGoal").onclick=function(){const values={minKm:money($("goal-min-km").value),maxKm:money($("goal-max-km").value),minHour:money($("goal-min-hour").value),maxHour:money($("goal-max-hour").value),kmShift:num($("goal-km-shift").value),hoursShift:num($("goal-hours-shift").value),workDays:money($("goal-work-days").value)};
if(Object.values(values).some(value=>!Number.isFinite(value)||value<=0)||values.workDays>31){msg("Completa las siete metas con valores válidos mayores que cero");return}
if(values.maxKm<values.minKm||values.maxHour<values.minHour){msg("Los valores máximos deben ser iguales o mayores que los mínimos");return}
const before=structuredClone(S);S.s.dias=values.workDays;delete values.workDays;values.app=$("goal-app").value;S.b.goal=values;if(!commitEdit(before))return;renderBud();renderSet();renderIni();msg("Metas guardadas y presupuesto recalculado")};
$("configure-budget").onclick=function(){const editor=$("personal-categories");editor.open=true;editor.scrollIntoView({behavior:"smooth",block:"start"})};
var sv='<svg viewBox="0 0 42 42" width="170" height="170" role="img" aria-label="Gastos por categoría"><circle cx="21" cy="21" r="15.9155" fill="none" stroke="var(--line)" stroke-width="6"/>',off=25,lg="";
ks.forEach(function(k,i){var v=tot[k]||0;if(!v)return;var p=v/T*100;sv+='<circle cx="21" cy="21" r="15.9155" fill="none" stroke="'+COL[i%8]+'" stroke-width="6" stroke-dasharray="'+p+' '+(100-p)+'" stroke-dashoffset="'+off+'"/>';off-=p;lg+='<div class="kv"><span><i class="dot" style="background:'+COL[i%8]+'"></i>'+esc(k)+'</span><b>'+cop(v)+' · '+Math.round(p)+'%</b></div>'});
$("bdon").innerHTML=T?'<div style="text-align:center">'+sv+'</svg></div>'+lg:'<p class="mute">Registra un gasto personal para ver el gráfico.</p>';
var h="";ks.forEach(function(k,i){var bud=Object.hasOwn(b.cat,k)?Number(b.cat[k])||0:0,sp=tot[k]||0;if(!bud&&!sp)return;var ratio=bud?sp/bud:0,p=bud?Math.min(100,Math.round(ratio*100)):0,over=bud>0&&sp>bud,warning=bud>0&&!over&&ratio>=.8,state=over?'is-over':warning?'is-warning':bud?'is-healthy':'is-unbudgeted',status=!bud?'Sin presupuesto':over?'Excedido por '+cop(sp-bud):'Disponible '+cop(Math.max(0,bud-sp));h+='<article class="budget-category-progress metric-card '+state+'"><div class="budget-category-heading"><b>'+esc(k)+'</b><span>'+cop(sp)+(bud?' de '+cop(bud):'')+'</span></div><div class="budget-progress" role="progressbar" aria-label="Avance de '+esc(k)+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+p+'"><div class="budget-progress-fill" style="width:'+p+'%"></div></div><small class="budget-category-status">'+status+'</small></article>'});
$("bbars").innerHTML=h||'<p class="mute">Define un presupuesto por categoría para ver el avance.</p>';
var bl=es.slice().sort(function(a,b){return a.f<b.f?1:a.f>b.f?-1:b.id-a.id});
$("bhist").innerHTML=bl.length?bl.map(function(x){return'<div class="item"><div><div>'+esc(x.c)+' · '+cop(x.v)+'</div><div class="mute">'+dmy(x.f)+(x.f>today?' · Fecha futura':'')+(x.n?' · '+esc(x.n):'')+'</div></div><button type="button" class="x" data-id="'+esc(x.id)+'" aria-label="Editar gasto personal" data-icon="edit">Editar</button></div>'}).join(""):'<p class="mute">Sin gastos personales en este mes.</p>'}
$("f").onchange=loadDay;fix();buildDay();loadDay();
$("bm").value=iso(new Date()).slice(0,7);$("bm").onchange=renderBud;
var BK=[];
function buildBud(){fix();BK=Object.keys(S.b.cat);$("bcat").innerHTML=BK.map(function(k,i){var options='<option value="">Sin programar</option>';for(var day=1;day<=31;day++)options+='<option value="'+day+'"'+(Number(S.b.payDays[k])===day?' selected':'')+'>'+day+' de cada mes</option>';return'<details class="category-editor"><summary data-icon="tag">'+esc(k)+'</summary><div class="category-editor-fields"><div class="category-editor-field"><label for="bn_'+i+'">Nombre</label><input id="bn_'+i+'" value="'+esc(k)+'" aria-label="Nombre"></div><div class="category-editor-field"><label for="ba_'+i+'">Presupuesto mensual</label><input data-pesos id="ba_'+i+'" inputmode="numeric" value="'+moneyField(S.b.cat[k]||"")+'" aria-label="Presupuesto de '+esc(k)+'"></div><div class="category-editor-field"><label for="pday_'+i+'">Día de pago</label><select id="pday_'+i+'" aria-label="Día de pago de '+esc(k)+'">'+options+'</select></div><button type="button" class="x" data-icon="trash" data-i="'+i+'" aria-label="Borrar '+esc(k)+'">Borrar</button></div></details>'}).join("")}
function applyBud(removed, added) {
  const before=structuredClone(S),b=S.b,current=iso(new Date()).slice(0,7);
  const rows=BK.map((previous,index)=>({
    previous,name:$("bn_"+index).value.trim()||previous,
    amount:parseCOP($("ba_"+index).value),day:Number($("pday_"+index).value)||0
  })).filter((_,index)=>index!==removed);
  if(added)rows.push({name:added,amount:0,day:0});
  if(rows.some(x=>x.amount===null)){msg("Escribe presupuestos en pesos completos, sin valores negativos.");return false;}
  if(new Set(rows.map(x=>x.name)).size!==rows.length){msg("Cada categoría debe tener un nombre distinto");return false;}
  const renames=new Map(rows.filter(x=>x.previous).map(x=>[x.previous,x.name]));
  const starts=[],history=(b.payRuleHistory||[]).map(rule=>({...rule,name:renames.get(rule.name)??rule.name}));
  for(const name of BK){
    const day=Number(b.payDays?.[name])||0, amount=Number(b.cat[name])||0;
    const start=b.payStarts?.[name]||current, updated=rows.find(x=>x.previous===name), nextName=updated?.name??name;
    if(day&&updated?.day===day&&updated.amount===amount){starts.push([nextName,start]);continue;}
    // Freeze the old recurring rule only for months it actually covered.
    if(day&&start<current) history.push({name:nextName,from:start,until:current,day,budget:amount});
    if(updated?.day)starts.push([nextName,current]);
  }
  b.payRuleHistory=history;
  b.e.forEach(record=>{record.c=renames.get(record.c)??record.c});
  b.cat=Object.fromEntries(rows.map(x=>[x.name,x.amount]));
  b.payDays=Object.fromEntries(rows.filter(x=>x.day>0).map(x=>[x.name,x.day]));
  b.payStarts=Object.fromEntries(starts);
  b.paidOutside=(b.paidOutside||[]).map(payment=>({...payment,name:renames.get(payment.name)??payment.name}));
  return commitEdit(before);
}
function saveBudgetCategories(message) {
  buildBud();renderBud();renderGC();renderHist();renderIni();msg(message);
}
$("saveB").onclick=()=>{if(applyBud())saveBudgetCategories("Guardado. Los pagos de meses anteriores no cambiaron.");};
$("badd").onclick=()=>{
  const name=$("bnew").value.trim();
  if(!name)return msg("Escribe un nombre");
  if(!applyBud(undefined,name))return;
  $("bnew").value="";saveBudgetCategories("Categoría agregada");
};
$("bcat").onclick=event=>{
  const button=event.target.closest("button[data-i]");if(!button)return;
  const index=Number(button.dataset.i);
  cdel(button,()=>{if(applyBud(index))saveBudgetCategories("Categoría quitada. Se conservó el historial.");});
};
var IP="hoy",DOCS=["SOAT","Tecnomecánica","Seguro"];
function rng(p,q){var t=new Date(),e=iso(t),a=new Date(t);if(p=="cus")return[$(q+"c1").value||e,$(q+"c2").value||e,1];if(p=="ant")return[iso(new Date(t.getFullYear(),t.getMonth()-1,1)),iso(new Date(t.getFullYear(),t.getMonth(),0)),1];if(p=="hoy")return[e,e,1];if(p=="semana"){const w=currentWeek(t);return[w.start,e,t.getDay()||7]}if(p=="mes"){a.setDate(t.getDate()-29);return[iso(a),e,30]}return[iso(new Date(t.getFullYear(),t.getMonth(),1)),e,t.getDate()]}
function bump(k){if(k>(S.mo.km||0))S.mo.km=k}
// The form is a draft until its own save succeeds. A vehicle change must never
// implicitly discard it, nor write it into the destination vehicle.
const vehicleFichaFields=["mp","ma","mbrand","mline","mcc","mreg","mdept","mval","mrate","mc","mk"];
let vehicleFichaBaseline="",vehicleTransition=null;
function vehicleFichaSignature(){return JSON.stringify(vehicleFichaFields.map(id=>[$(id).value.trim(),$(id).validity.badInput]));}
function vehicleFichaError(id,message){
  const field=$(id);
  field.closest("details")?.setAttribute("open","");
  field.focus();field.setCustomValidity(message);field.reportValidity();msg(message);return false;
}
for(const id of vehicleFichaFields){
  for(const event of ["input","change"])$(id).addEventListener(event,()=>$(id).setCustomValidity(""));
}
function saveVehicleFicha(){
  for(const id of vehicleFichaFields)$(id).setCustomValidity("");
  const value=id=>$(id).value.trim(),placa=value("mp").toUpperCase(),anio=value("ma"),matricula=value("mreg");
  const numberOf=id=>$(id).validity.badInput?null:parseMeasure(value(id));
  const cc=numberOf("mcc"),km=parseCOP(value("mk")),avaluo=parseCOP(value("mval")),tarifa=numberOf("mrate");
  if(placa&&(!/^[A-Z0-9][A-Z0-9 -]{0,18}[A-Z0-9]$/.test(placa)||!/[A-Z0-9]{2}/.test(placa.replace(/[^A-Z0-9]/g,""))))return vehicleFichaError("mp","Escribe una placa válida, con letras o números.");
  if(anio&&!/^(19|20)\d{2}$/.test(anio))return vehicleFichaError("ma","Escribe un año modelo de cuatro cifras.");
  if(cc===null||!Number.isSafeInteger(cc)||(value("mcc")&&cc<=0))return vehicleFichaError("mcc","Escribe un cilindraje entero mayor que cero.");
  if(km===null)return vehicleFichaError("mk","Escribe un kilometraje entero, sin valores negativos.");
  if(avaluo===null)return vehicleFichaError("mval","Escribe un avalúo válido en pesos enteros.");
  if(tarifa===null||tarifa>100)return vehicleFichaError("mrate","Escribe una tarifa entre 0 y 100 %.");
  if(matricula&&!Number.isFinite(civilSerial(matricula)))return vehicleFichaError("mreg","Escribe una fecha de matrícula válida.");
  const before=structuredClone(S);
  const oilOdometer=value("mk")&&km!==Number(S.mo.km||0)?{date:iso(new Date()),km}:S.mo.oilOdometer;
  S.mo={...S.mo,oilOdometer,placa,anio,marca:value("mbrand"),linea:value("mline"),cc,matricula,departamento:value("mdept"),avaluo,
    tarifa:value("mrate")?tarifa:1.5,color:value("mc"),km};
  if(!commitEdit(before))return false;
  all();msg("Ficha guardada y obligaciones recalculadas");return true;
}
function continueVehicleTransition(chosen){
  storeActiveVehicle();const before=structuredClone(S);
  if(chosen){
    if(!S.vehicles.some(v=>v.id===chosen))return;
    S.activeVehicleId=chosen;restoreActiveVehicle();
  }else{
    if(S.vehicles.length===1)for(const day of Object.values(S.k))if(!day.vehicleId)day.vehicleId=S.activeVehicleId;
    const id="moto-"+uid();S.mo={};S.doc={};S.p27={};S.ov={};S.ohist=[];S.m=[];S.t=[];S.dp={};S.iv={};S.pc={};S.cx=[];
    S.activeVehicleId=id;S.vehicles.push(vehicleSnapshot(id));
  }
  if(!commitEdit(before)){$("vehicle-select").value=S.activeVehicleId;return;}
  all();resetVehicleEditors();msg(chosen?"Vehículo cambiado":"Nueva moto agregada. Completa su ficha");
}
function openVehicleDraftDialog(chosen){
  let dialog=$("vehicle-draft-dialog");
  if(!dialog){
    dialog=document.createElement("dialog");dialog.id="vehicle-draft-dialog";dialog.className="card";
    dialog.setAttribute("aria-labelledby","vehicle-draft-title");
    dialog.innerHTML='<h2 id="vehicle-draft-title">Cambios sin guardar</h2><p>Decide qué hacer con los cambios de la ficha de la moto actual.</p><div class="row"><button type="button" data-action="stay" class="sec" data-icon="edit" autofocus>Seguir editando</button><button type="button" data-action="discard" class="sec" data-icon="close">Descartar cambios</button><button type="button" data-action="save" data-icon="check">Guardar ficha y continuar</button></div>';
    $("t-mot").append(dialog);
    dialog.addEventListener("close",()=>{if(!dialog.open)vehicleTransition=null;});
    dialog.addEventListener("click",event=>{
      const action=event.target.closest("button[data-action]")?.dataset.action;
      if(!action||!vehicleTransition)return;
      const next=vehicleTransition;vehicleTransition=null;dialog.close();
      if(action==="stay")return;
      if(action==="save"&&!saveVehicleFicha())return;
      continueVehicleTransition(next.chosen);
    });
  }
  vehicleTransition={chosen};dialog.showModal();
}
function requestVehicleTransition(chosen){
  if(vehicleFichaBaseline!==vehicleFichaSignature()){openVehicleDraftDialog(chosen);return;}
  if(!chosen&&!confirm("¿Agregar otra moto? La ficha y el historial de la actual se conservan."))return;
  continueVehicleTransition(chosen);
}
function renderMoto(){renderVehicles();var m=S.mo||{};$("mp").value=m.placa||"";$("ma").value=m.anio||"";$("mbrand").value=m.marca||"";$("mline").value=m.linea||"";$("mcc").value=m.cc||"";$("mreg").value=m.matricula||"";$("mdept").value=m.departamento||"";$("mval").value=moneyField(m.avaluo||"");$("mrate").value=String(m.tarifa??1.5).replace(".",",");$("mc").value=m.color||"";$("mk").value=m.km||"";$("vehicle-data-note").textContent="Datos de placa no se consultan automáticamente: RUNT solicita placa y documento del propietario. Ingresa los datos de tu tarjeta y confirma avalúo y vencimientos en fuentes oficiales.";vehicleFichaBaseline=vehicleFichaSignature();
var l=[];S.m.forEach(function(x){l.push({k:"m",id:x.id,f:x.f,a:esc(x.c)+" · "+cop(x.v),b:(Number.isFinite(Number(x.km))?Number(x.km):0)+" km"+(x.n?" · "+esc(x.n):"")})});l.sort(function(a,b){return a.f<b.f?1:a.f>b.f?-1:b.id-a.id});
$("mhist").innerHTML=l.length?l.slice(0,15).map(function(x){return'<div class="item"><div><div>'+x.a+'</div><div class="mute">'+dmy(x.f)+" · "+x.b+'</div></div><button type="button" class="x" data-k="'+x.k+'" data-id="'+esc(x.id)+'" aria-label="Borrar registro" data-icon="trash">Borrar</button></div>'}).join(""):'<p class="mute">Sin registros de la moto todavía.</p>'}
$("mf").value=iso(new Date());
$("ichips").onclick=function(e){var b=e.target.closest("button");if(!b)return;IP=b.dataset.p;$("icus").hidden=IP!="cus";[].forEach.call($("ichips").children,function(c){c.classList.toggle("sec",c!==b);c.setAttribute("aria-pressed",String(c===b))});renderIni();renderIni2()};
$("vehicle-select").onchange=function(){
  const chosen=this.value;this.value=S.activeVehicleId;
  if(chosen&&chosen!==S.activeVehicleId)requestVehicleTransition(chosen);
};
$("add-vehicle").onclick=()=>requestVehicleTransition(null);
$("mfs").onclick=saveVehicleFicha;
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
    return {day};
  });
  // Same domain calculation as the period reports, but preserves this chart's
  // available-after-personal-costs meaning.
  const dayValues=days.map(({day})=>({day, net:calc([day,day,1]).disponible}));
  const largest = Math.max(1, ...dayValues.map(({net}) => Math.abs(net)));
  const hasLosses = dayValues.some(({net}) => net < 0);
  const hasGains = dayValues.some(({net}) => net > 0);
  const scale = hasLosses && hasGains ? "mixed" : hasLosses ? "losses" : "gains";
  const items = dayValues.map(({day, net}) => {
    const fraction = Math.abs(net) / largest * 100;
    const bar = net === 0 ? "" : '<span class="daily-bar ' + (net < 0 ? "loss" : "gain") +
      '" style="--bar-width:' + fraction.toFixed(2) + '%"></span>';
    return '<li class="daily-row"><time datetime="' + esc(day) + '" aria-label="' + dmy(day) + '">' +
      fd(day) + '</time><div class="daily-track" aria-hidden="true">' + bar +
      '</div><b class="daily-value' + (net < 0 ? " neg" : "") + '">' + cop(net) + '</b></li>';
  }).join("");
  return '<div class="daily-head mute"><span>Fecha</span><span>Saldo disponible</span></div>' +
    '<ol class="daily-chart ' + scale + '" aria-label="Saldo diario después de gastos personales en COP">' + items + '</ol>';
}
function renderIni2(){$("ievo").innerHTML=evo();var o=calc(rng(IP,"i")),k=Object.keys(o.apps),T=0;k.forEach(function(n){T+=o.apps[n].ing-o.apps[n].com});$("iapp").innerHTML=k.length&&T>0?k.sort(function(a,b){return(o.apps[b].ing-o.apps[b].com)-(o.apps[a].ing-o.apps[a].com)}).map(function(n,i){var v=o.apps[n].ing-o.apps[n].com,p=Math.max(0,v/T*100);return'<div style="margin:10px 0"><div class="kv" style="border:0;padding:0"><span>'+esc(n)+'</span><span>'+cop(v)+' · '+Math.round(p)+'%</span></div><div class="bar"><div style="width:'+p+'%;background:'+COL[i%8]+'"></div></div></div>'}).join(""):'<p class="mute">Sin ingresos en este periodo.</p>'}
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
function renderCom(){var s=S.s;$("comis").innerHTML=APPS.map(function(a){var m=(s.cm&&s.cm[a])=="fix";return'<div><label for="cm_'+esc(a)+'">'+esc(a)+'</label><select id="cm_'+esc(a)+'" data-a="'+esc(a)+'"><option value="pct"'+(m?'':' selected')+'>Porcentaje (%)</option><option value="fix"'+(m?' selected':'')+'>Fijo por día (COP)</option></select><input '+(m?"data-pesos":"")+' id="cp_'+esc(a)+'" inputmode="decimal" aria-label="Valor de la comisión de '+esc(a)+'" style="margin-top:6px" value="'+(m?cop((s.cf&&s.cf[a])||0):String((s.com&&s.com[a])||0).replace(".",","))+'"></div>'}).join("")}
$("comis").onchange=function(e){var t=e.target;if(!t.dataset||!t.dataset.a)return;var a=t.dataset.a,s=S.s;const field=$("cp_"+a), fixed=t.value==="fix";field.toggleAttribute("data-pesos",fixed);field.value=fixed?cop((s.cf&&s.cf[a])||0):String((s.com&&s.com[a])||0).replace(".",",")};
var MC=["Mantenimiento","Repuestos","Aceite","Llantas","Kit de arrastre","Frenos"];
var IV0={"Aceite de motor":{km:2000},"Filtro de aceite":{km:2000},"Filtro de aire":{km:6000},"Bujía":{km:8000},"Lubricación de cadena":{km:500},"Kit de arrastre":{km:20000},"Aceite de suspensión":{km:15000},"Líquido de frenos":{mes:12}};
var BASEC=["Aceite de motor","Filtro de aceite","Filtro de aire","Bujía","Lubricación de cadena","Kit de arrastre","Pastillas de freno","Disco de freno","Líquido de frenos","Llantas","Batería","Sistema eléctrico","Suspensión delantera","Aceite de suspensión","Luces","Revisión general","Limpieza y lubricación"];
function cnt(o){return(o.d||[]).length+(o.g||[]).length+(o.m||[]).length+(o.t||[]).length+((o.b&&o.b.e)||[]).length}
function comps(){var a=Array.from(new Set(BASEC.concat(S.cx||[],Object.keys(S.pc||{}))));S.m.forEach(function(x){if(a.indexOf(x.c)<0)a.push(x.c)});return a}
function ivOf(c){var v=S.iv[c]||IV0[c]||{};return{km:v.km||0,mes:v.mes||0}}
function copyT(t){try{navigator.clipboard.writeText(t).then(function(){msg("Copiado")},function(){$("imp").value=t;msg("Copia el texto del cuadro")})}catch(e){$("imp").value=t;msg("Copie el texto del cuadro")}}
const deleteConfirmations=new WeakMap();
function cdel(button,action,hint="¿Borrar?"){
  const pending=deleteConfirmations.get(button);
  if(pending){clearTimeout(pending.timer);pending.restore();action();return;}
  const text=button.textContent,label=button.getAttribute("aria-label");
  const restore=()=>{
    deleteConfirmations.delete(button);button.textContent=text;
    if(label===null)button.removeAttribute("aria-label");else button.setAttribute("aria-label",label);
  };
  button.textContent=hint;button.setAttribute("aria-label",hint);
  deleteConfirmations.set(button,{restore,timer:setTimeout(restore,3000)});
}
let budgetReturnTab = "ini";
let settingsOverlayOpen = false;
function closeSettingsOverlay(restoreFocus=true){
  if(!settingsOverlayOpen)return;
  $("profile-menu").open=false;
  $("t-set").className="sec-tab";
  settingsOverlayOpen=false;
  $("settings-toggle").setAttribute("aria-expanded","false");
  if(restoreFocus)$("settings-toggle").focus({preventScroll:true});
}
function openSettingsOverlay(profile=false){
  const panel=$("t-set");
  const wasOpen=settingsOverlayOpen;
  panel.className="sec-tab on settings-overlay";
  settingsOverlayOpen=true;
  if(!wasOpen)panel.scrollTop=0;
  $("settings-toggle").setAttribute("aria-expanded","true");
  if(profile){
    $("profile-menu").open=true;
    $("profile-trigger").focus();
  }else panel.querySelector(".profile-subview-close").focus({preventScroll:true});
}
document.addEventListener("click",function(e){
  if(e.target.closest("#t-set .profile-subview-close")){closeSettingsOverlay();return;}
  if(e.target.closest("#budget-back")){
    showTab(budgetReturnTab);
    (document.querySelector('nav [aria-current="page"]')||$("ttl")).focus({preventScroll:true});
    return;
  }
  const scrollTarget=e.target.closest("[data-scroll-to]");
  if(scrollTarget){
    $(scrollTarget.dataset.scrollTo)?.scrollIntoView({behavior:"smooth",block:"start"});
    return;
  }
  const button=e.target.closest(".go");
  if(button){
    if(button.id==="settings-toggle"){
      if(settingsOverlayOpen)closeSettingsOverlay();else openSettingsOverlay();
      return;
    }
    showTab(button.dataset.go);
    $("ttl").focus({preventScroll:true});
    return;
  }
  if(settingsOverlayOpen&&!e.target.closest("#t-set, #cloud-recovery-dialog"))closeSettingsOverlay();
});
document.addEventListener("keydown",function(e){
  if(e.key!=="Escape"||e.defaultPrevented||e.target.closest?.("dialog[open]")||!settingsOverlayOpen)return;
  if($("profile-menu").open&&e.target.closest("#profile-menu")){
    $("profile-menu").open=false;
    $("profile-trigger").focus({preventScroll:true});
  }else closeSettingsOverlay();
});
document.querySelector(".skip-to-content").addEventListener("click",function(e){
  e.preventDefault();$("app-content").focus();
});
$("garage-add-maintenance").onclick=function(){
  const editor=$("garage-maintenance");
  editor.open=true;
  editor.scrollIntoView({block:"start"});
  editor.querySelector("summary").focus({preventScroll:true});
};
function oilGarage(){return{id:S.activeVehicleId,m:S.m,mo:S.mo,iv:S.iv};}
function oilForActive(){return MotoOilMileage.progress(oilGarage(),S.k,S.vehicles.length,iso(new Date()));}
function oilService(){return MotoOilMileage.schedule(oilGarage(),iso(new Date()));}
function oilSignature(service){
  if(!service)return "";
  return JSON.stringify([S.activeVehicleId,service.last.id??null,service.last.f,service.last.km,service.interval,service.months]);
}
let oilEditSignature="";
function openOilInterval(){
  const service=oilService();
  if(!service)return msg("Registra primero el cambio de aceite.");
  oilEditSignature=oilSignature(service);
  $("oil-edit-anchor").textContent="Último cambio: "+dmy(service.last.f)+" · "+cn(service.last.km)+" km";
  $("oil-edit-km").value=service.interval;
  $("oil-edit-months").value=service.months||"";
  paintOilInterval();
  $("garage-oil-dialog").showModal();
  $("oil-edit-km").focus();
}
function oilEditValues(){
  const raw=$("oil-edit-km").value.trim(),monthsRaw=$("oil-edit-months").value.trim();
  return{km:/^\d+$/.test(raw)?Number(raw):null,months:monthsRaw===""?0:/^\d+$/.test(monthsRaw)?Number(monthsRaw):null};
}
function paintOilInterval(){
  const service=oilService(),{km,months}=oilEditValues(),preview=$("oil-edit-preview");
  const update=MotoOilMileage.updateInterval(oilGarage(),iso(new Date()),km,months);
  if(!update||oilEditSignature!==oilSignature(service)){
    preview.textContent=oilEditSignature!==oilSignature(service)?"El servicio o intervalo cambió. Cierra y vuelve a abrir este formulario.":"Introduce kilómetros enteros mayores que cero y meses enteros entre 0 y 1.200.";
    $("oil-edit-save").disabled=true;
    return;
  }
  $("oil-edit-save").disabled=false;
  const current=oilForActive(),next=service.last.km+km;
  const left=current?Math.round((next-current.current)*100)/100:null;
  const fmt=n=>Number(n).toLocaleString("es-CO",{maximumFractionDigits:2});
  const due=months>0?addCivilMonths(service.last.f,months):"";
  const dateStatus=due?(due<iso(new Date())?" (vencida)":due===iso(new Date())?" (hoy)":""):"";
  preview.textContent="Próximo: "+fmt(next)+" km"+(left==null?"":left===0?" · Toca ahora":left>0?" · Faltan "+fmt(left)+" km":" · Pasado por "+fmt(-left)+" km")+(due?" · Fecha límite: "+dmy(due)+dateStatus:"");
}
$("garage-oil-edit").onclick=openOilInterval;
$("oil-edit-cancel").onclick=()=>$("garage-oil-dialog").close();
$("garage-oil-dialog").addEventListener("close",()=>{if($("garage-oil-dialog").open)return;oilEditSignature="";if(!$("garage-oil-edit").hidden&&$("t-mot").classList.contains("on"))$("garage-oil-edit").focus({preventScroll:true});});
$("oil-edit-km").addEventListener("input",paintOilInterval);
$("oil-edit-months").addEventListener("input",paintOilInterval);
$("oil-edit-form").addEventListener("submit",event=>{
  event.preventDefault();
  const service=oilService(),{km,months}=oilEditValues();
  if(!service||oilEditSignature!==oilSignature(service)){msg("El registro cambió. Cierra y vuelve a abrir.");paintOilInterval();return;}
  const update=MotoOilMileage.updateInterval(oilGarage(),iso(new Date()),km,months);
  if(!update){paintOilInterval();return;}
  if(km===service.interval&&months===service.months){
    $("garage-oil-dialog").close();msg("El intervalo no ha cambiado.");return;
  }
  const before=structuredClone(S),i=S.m.indexOf(update.last);
  if(i<0)return;
  S.m[i]=update.record;S.iv[MotoOilMileage.component]=update.settings;
  if(!commitEdit(before)){$("oil-edit-preview").textContent="No se pudo guardar el intervalo. Revisa el espacio del navegador y vuelve a intentar.";return;}
  $("garage-oil-dialog").close();
  if($("mcmp").value===MotoOilMileage.component&&!$("garage-maintenance").open)$("mcmp").onchange();
  all();msg("Intervalo actualizado. No se agregó ningún gasto.");
});
window.addEventListener("cuentasmoto:scopechange",()=>{if($("garage-oil-dialog").open)$("garage-oil-dialog").close();});
function nextM(){var L={},r=[],km=S.mo.km||0,t0=civilSerial(iso(new Date()));S.m.forEach(function(x){if(!L[x.c]||x.f>L[x.c].f||(x.f===L[x.c].f&&x.km>=L[x.c].km))L[x.c]=x});const oilServicePlan=oilService();if(oilServicePlan)L[MotoOilMileage.component]=oilServicePlan.last;else delete L[MotoOilMileage.component];Object.keys(L).forEach(function(c){var x=L[c],iv=ivOf(c),isOil=c===MotoOilMileage.component,ik=isOil?oilServicePlan.interval:x.int>0?x.int:iv.km,im=isOil?oilServicePlan.months:x.mes>0?x.mes:iv.mes;if(!ik&&!im)return;var o={c:c,last:x.f,lastKm:x.km};if(ik){o.next=x.km+ik;o.left=o.next-km;if(c===MotoOilMileage.component){var oil=oilForActive();if(oil){o.next=oil.next;o.left=oil.left;o.oil=oil}}}if(im){o.nd=addCivilMonths(x.f,Number(im));o.dleft=o.nd?Math.round((civilSerial(o.nd)-t0)/864e5):Infinity}o.urg=!!((o.oil?o.oil.stage:ik&&km&&o.left<=300)||(im&&o.dleft<=30));o.ord=ik?o.left:99999;r.push(o)});return r.sort(function(a,b){return a.ord-b.ord})}
function alerts(){var a=[],km=S.mo.km||0,t0=civilSerial(iso(new Date())),up=[],lead=Number(S.remindDays)||30;DOCS.forEach(function(d){var f=S.doc[d];if(!f)return;var n=Math.round((civilSerial(f)-t0)/864e5);if(n<0)a.push({t:"📄 "+d+" vencido hace "+(-n)+" días",u:1});else if(n<=lead)a.push({t:"📄 "+d+" vence en "+n+" días ("+dmy(f)+")",u:1});else up.push({n:n,t:"📄 Próximo: "+d+" vence el "+dmy(f)+" (en "+n+" días)"})});
var nx=nextM();nx.forEach(function(x){if(x.urg){var m=[];if(x.next!=null&&(x.oil?x.oil.stage:km&&x.left<=300))m.push(x.left<0?"pasado por "+(-x.left)+" km":"toca en "+x.left+" km");if(x.nd&&x.dleft<=30)m.push(x.dleft<0?"vencido hace "+(-x.dleft)+" días":"vence en "+x.dleft+" días");a.push({t:"🔧 "+x.c+": "+m.join(" · "),u:1})}});
var ym=iso(new Date()).slice(0,7),sp={};S.b.e.forEach(function(x){if(x.f.slice(0,7)==ym)sp[x.c]=(sp[x.c]||0)+x.v});Object.keys(S.b.cat).forEach(function(k){var b=S.b.cat[k];if(b>0&&(sp[k]||0)>=b*.9)a.push({t:"💰 "+k+": "+Math.round((sp[k]||0)/b*100)+"% del presupuesto",u:1})});
if(a.length)return a;up.sort(function(p,q){return p.n-q.n});if(up[0])a.push({t:up[0].t});if(nx[0])a.push({t:"🔧 Próximo: "+nx[0].c+(nx[0].next!=null?" a los "+nx[0].next+" km"+((km||nx[0].oil)?" (faltan "+nx[0].left+")":""):" el "+dmy(nx[0].nd))});return a}
function renderMoto2(){var cs=comps(),o="";cs.forEach(function(c){o+="<option>"+esc(c)+"</option>"});["mcmp","pcc"].forEach(function(id){var v=$(id).value;$(id).innerHTML=o;if(cs.indexOf(v)>-1)$(id).value=v});
renderParts();
var nx=nextM(),km=S.mo.km||0,mn=0,mx=0,ok=0;
$("mnext").innerHTML=nx.length?nx.map(function(x){var p=S.pc[x.c],pr="Sin información de precios";if(p&&(p.rmin||p.rmax||p.lmin||p.lmax)){var a=(p.rmin||0)+(p.lmin||0),b=(p.rmax||0)+(p.lmax||0);pr=cop(a)+" – "+cop(b);mn+=a;mx+=b;ok=1}var w=[];if(x.next!=null)w.push("a los "+x.next+" km"+((km||x.oil)?(x.left>=0?" (faltan "+x.left+")":" (pasado "+(-x.left)+")"):""));if(x.nd)w.push(dmy(x.nd)+" ("+(x.dleft>=0?"en "+x.dleft+" días":"vencido")+")");return'<div class="kv"><span>'+esc(x.c)+'<div class="mute">Último: '+dmy(x.last)+' · '+x.lastKm+' km<br>Estimado: '+pr+'</div></span><b class="'+(x.urg?"neg":"")+'">'+w.join("<br>")+'</b></div>'}).join("")+(ok?'<p class="mute">Estimado de los listados: '+cop(mn)+' – '+cop(mx)+'. No afecta la ganancia hasta que lo registre como pagado.</p>':""):'<p class="mute">Registra un mantenimiento para ver cuándo toca el siguiente.</p>'}
// Guardar servicio, intervalos y gasto como una sola edición local.
$("addM").onclick=function(){
  const field=(key)=>$(key).value.trim(),v=parseCOP(field("mv")),k=parseMeasure(field("mkm")),ik=parseMeasure(field("mint")),im=parseMeasure(field("mmes"));
  const date=field("mf")||iso(new Date());
  if(!field("mkm")||!Number.isSafeInteger(k)||k<0){$("mkm").focus();return msg("Escribe un kilometraje entero, de cero en adelante.")}
  if(v===null||($("mpag").checked&&v<=0)){$("mv").focus();return msg("Escribe un valor mayor que cero para guardar el gasto.");}
  if(!Number.isSafeInteger(ik)||ik<0){$("mint").focus();return msg("Escribe un intervalo entero en kilómetros.");}
  if(!Number.isSafeInteger(im)||im<0||im>1200){$("mmes").focus();return msg("Escribe un intervalo entero de hasta 1.200 meses.");}
  if(!motoDate(date)||date>iso(new Date())){$("mf").focus();return msg("Selecciona la fecha en que hiciste el servicio (hoy o antes).");}
  if(ik>Number.MAX_SAFE_INTEGER-k){$("mint").focus();return msg("El intervalo en kilómetros es demasiado grande.");}
  const before=structuredClone(S),id=uid(),c=$("mcmp").value,pg=$("mpag").checked;
  S.m.push({id,c,f:date,km:k,v,int:ik,mes:im,n:field("mn"),g:pg?1:0});
  if(pg) S.g.push({id,f:date,c:maintenanceExpenseCategory(),v,km:k,d:c,m:1,vehicleId:S.activeVehicleId});
  S.iv[c]={km:ik||ivOf(c).km,mes:im||ivOf(c).mes};bump(k);
  if(!commitEdit(before))return;
  clearMaintenanceDraft();
  all();msg("Mantenimiento guardado");
};
function clearMaintenanceDraft(){
  ["mv","mkm","mn","mcn"].forEach(id=>{$(id).value=""});
  $("mf").value=iso(new Date());$("mpag").checked=true;
  $("mcmp").onchange();
}
function resetVehicleEditors(){
  $("mcmp").selectedIndex=0;$("pcc").selectedIndex=0;
  clearMaintenanceDraft();loadPartQuote();toggleObEditor(false);refreshDateWeekdays();
}
$("mcmp").onchange=function(){var v=ivOf($("mcmp").value);$("mint").value=v.km||"";$("mmes").value=v.mes||""};
$("mhist").onclick=function(e){var x=e.target.closest("button");if(!x)return;var id=+x.dataset.id,k=x.dataset.k;cdel(x,function(){const before=structuredClone(S),vehicle=S.activeVehicleId;const linked=y=>!y.vehicleId||y.vehicleId===vehicle;if(k=="m"){S.m=S.m.filter(function(y){return y.id!=id});S.g=S.g.filter(function(y){return!(y.id==id&&y.m&&linked(y))})}else{S.t=S.t.filter(function(y){return y.id!=id});S.g=S.g.filter(function(y){return!(y.id==id&&y.t&&linked(y))})}if(!commitEdit(before))return;all();msg("Registro y gasto relacionado borrados")})};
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
      '<button type="button" class="sec part-edit" data-icon="edit" data-part="' + esc(name) + '">Editar</button></article>';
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
  const before=structuredClone(S);
  S.pc = {...S.pc, [name]:quote};
  if(!commitEdit(before))return;
  all();
  document.querySelector(".part-editor").open = false;
  msg("Cotización guardada");
};
$("mca").onclick=function(){const before=structuredClone(S);var n=$("mcn").value.trim();if(!n||comps().indexOf(n)>-1){msg("Escribe un nombre nuevo");return}S.cx.push(n);if(!commitEdit(before))return;$("mcn").value="";all();$("pcc").value=n;loadPartQuote();msg("Componente agregado")};
const csvCell=value=>{
  let text=String(value??"");
  if(typeof value==="string"&&/^[\s]*[=+@-]|^[\t\r\n]/.test(text))text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
};
$("csv").onclick=function(){
  const rows=[["tipo","fecha","categoria_o_app","valor","comision_o_km","descripcion"]];
  for(const x of S.d)rows.push(["ingreso",x.f,x.app,x.ing,x.com??"",""]);
  for(const x of S.g)rows.push(["gasto",x.f,x.c,x.v,x.km??"",x.d||""]);
  for(const x of S.b.e)rows.push(["gasto_personal",x.f,x.c,x.v,"",x.n||""]);
  for(const [f,v] of Object.entries(S.k).sort())rows.push(["jornada",f,"km_horas",v.km,v.h,""]);
  for(const [f,v] of Object.entries(S.x).sort())rows.push(["extras",f,"bonos_propinas_otros",v.bon+v.prop+v.otr,"",""]);
  copyT(rows.map(row=>row.map(csvCell).join(",")).join("\r\n"));
};
$("bk").onclick=function(){var t="";try{t=localStorage.getItem(currentBackupKey())||""}catch(e){}if(!t){msg("No hay respaldo inicial");return}copyT(t)};
var TT={ini:"Inicio",reg:"Ingresos",gas:"Gastos",res:"Finanzas",mot:"Mi moto",mas:"Más",bud:"Presupuesto",set:"Ajustes"};
function setTtl(t){const title=TT[t]||"Cuentas de moto";$("ttl").textContent=title[0]+title.slice(1).toLocaleLowerCase("es-CO")}
function showTab(t){
  if(settingsOverlayOpen)closeSettingsOverlay(false);
  const current=document.querySelector(".sec-tab.on")?.id.slice(2);
  if(t==="bud"&&current&&current!=="bud")budgetReturnTab=current;
  document.querySelectorAll(".sec-tab").forEach(section=>section.classList.toggle("on",section.id==="t-"+t));
  document.querySelectorAll("nav button[data-t]").forEach(button=>{
    const active=button.dataset.t===t;
    button.classList.toggle("on",active);
    if(active)button.setAttribute("aria-current","page");else button.removeAttribute("aria-current");
  });
  setTtl(t);refreshDateWeekdays();window.scrollTo(0,0);
}
document.querySelector("nav").addEventListener("click",event=>{
  const button=event.target.closest("button[data-t]");
  if(!button)return;
  showTab(button.dataset.t);$("ttl").focus({preventScroll:true});
});
function syncApps(){APPS=["Didi","Picap","Uber","Yango","inDrive"].concat(S.ax||[])}
function cn(n){return new Intl.NumberFormat("es-CO",{maximumFractionDigits:0}).format(Math.round(n||0))}
function buildDay() {
  const primary = ["Didi","Picap","inDrive"];
  const field = (id,label) => '<label class="income-field"><span>' + esc(label) +
    '</span><input id="' + esc(id) + '" data-pesos inputmode="numeric" placeholder="$0"></label>';
  const appField = name => field("i_" + name,name==="Didi"?"DiDi":name);
  $("approws").innerHTML = '<div class="row income-grid journey-income-grid journey-primary-apps">' +
    primary.map(appField).join("") + '</div>' +
    '<div class="journey-additions"><div class="journey-income-grid journey-bonus">' + field("xp","Bono") + '</div>' +
    '<button type="button" class="sec journey-more-apps" data-icon="grid" id="journey-more-apps" aria-controls="journey-extra-fields" aria-expanded="false">Más apps</button>' +
    '<div id="journey-extra-fields" class="row income-grid journey-income-grid journey-extra-apps" hidden>' +
    APPS.filter(name=>!primary.includes(name)).map(appField).join("") + '</div></div>';
  $("journey-more-apps").onclick=()=>setExtraJourneyApps($("journey-extra-fields").hidden);
  let manual=$("journey-commission-fields");
  if(!manual){
    manual=document.createElement("div");manual.id="journey-commission-fields";manual.hidden=true;
    $("approws").after(manual);
  }
  manual.innerHTML=APPS.map((name,index)=>'<div class="card journey-commission-field" id="journey-commission-row-'+index+'" hidden><label for="journey-commission-'+index+'">Comisión de esta jornada · '+esc(name)+'</label><input id="journey-commission-'+index+'" type="text" data-pesos inputmode="numeric" placeholder="Ej. $18.000" aria-describedby="journey-commission-note-'+index+'"><small id="journey-commission-note-'+index+'" class="mute"></small></div>').join("");
}
function setExtraJourneyApps(open) {
  $("journey-extra-fields").hidden=!open;
  $("journey-more-apps").setAttribute("aria-expanded",String(open));
}
function updateJourneyCommissionFields(clear){
  const day=$("f").value||iso(new Date());
  const manual=$("journey-commission-fields");
  let visible=false;
  APPS.forEach((app,index)=>{
    const input=$("journey-commission-"+index),wrapper=$("journey-commission-row-"+index);
    if(clear)input.value="";
    const income=parseCOP($("i_"+app).value);
    const rows=S.d.filter(row=>row.f===day&&row.app===app);
    const show=!!income&&journeyCommissionChoice(rows,income)==="manual";
    wrapper.hidden=!show;
    if(!show)return;
    visible=true;
    const known=rows.every(row=>row.com!=null);
    const saved=known?" Comisión registrada antes de corregir el ingreso: "+cop(rows.reduce((sum,row)=>sum+(Number(row.com)||0),0))+".":" Esta jornada no tenía una comisión guardada.";
    $("journey-commission-note-"+index).textContent="No conocemos la tarifa original."+saved+" Escribe el importe real en pesos (0 si no hubo comisión). No se usará la tarifa actual.";
  });
  manual.hidden=!visible;
}
// Cambia entre el registro diario y el historial sin desmontar los datos de cada vista.
$("journey-tabs").addEventListener("click", function(event) {
  const button = event.target.closest("[data-journey-view]");
  if (!button) return;
  const history = button.dataset.journeyView === "history";
  $("journey-entry-panel").hidden = history;
  $("journey-history-panel").hidden = !history;
  document.querySelectorAll("[data-journey-view]").forEach(tab => {
    const active = tab === button;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
  });
});
$("journey-tabs").addEventListener("keydown",event=>{
  if(!["ArrowRight","ArrowLeft","Home","End"].includes(event.key))return;
  const tabs=Array.from($("journey-tabs").querySelectorAll('[role="tab"]')),index=tabs.indexOf(event.target);
  if(index<0)return;
  event.preventDefault();
  const next=event.key==="Home"?tabs[0]:event.key==="End"?tabs.at(-1):tabs[(index+1)%tabs.length];
  next.click();next.focus();
});
// Guarda los tramos en el registro diario y usa el total compatible con finanzas.
function summarizeShifts(pairs,{explicitSecondDay=false}={}) {
  if(!Array.isArray(pairs)||pairs.length>2)return {error:"Se permiten hasta dos jornadas."};
  if(!pairs.length)return {hours:null,minutes:0,spans:[]};
  const spans=[],time=/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/;
  const toMinutes=value=>Number(value.slice(0,2))*60+Number(value.slice(3,5));
  for(const [i,pair] of pairs.entries()){
    const {start,end,nextDay}=pair||{};
    if(nextDay!=null&&(i!==1||typeof nextDay!=="boolean"))return {error:"El día de inicio del segundo turno no es válido."};
    if(typeof start!=="string"||typeof end!=="string"||!time.test(start)||!time.test(end))return {error:"Completa inicio y fin de cada turno."};
    let a=toMinutes(start),b=toMinutes(end);
    if(a===b)return {error:"Salida y llegada no pueden ser iguales."};
    if(b<a)b+=1440;
    // Legacy records may imply +1 day from the order of clock times.
    // The current form always places the second start on the selected day.
    if(i&&(nextDay||(!explicitSecondDay&&a<spans[0].a))){a+=1440;b+=1440;}
    if(i&&explicitSecondDay&&!nextDay&&spans[0].b>=1440&&a<spans[0].b){
      return {error:"El primer turno termina al día siguiente. Si el segundo empieza después, elige Día siguiente."};
    }
    if(i&&(a<spans[0].b||(!nextDay&&b-spans[0].a>1440)))return {error:"Hay turnos que se cruzan o no están en orden. Corrige los horarios."};
    spans.push({a,b,start,end,...(nextDay?{nextDay:true}:{})});
  }
  const minutes=spans.reduce((sum,turn)=>sum+turn.b-turn.a,0);
  if(minutes>1440)return {error:"Los turnos no pueden sumar más de 24 horas."};
  return {minutes,hours:Math.round(minutes*100/60)/100,spans};
}
function shiftRows(){return Array.from($("shift-rows").querySelectorAll(".shift-row"))}
function shiftRange({a,b,start,end}){return start+(a>=1440?" (+1 día)":"")+" a "+end+(b>=1440?" (+1 día)":"")}
var manualShiftHours;
function shiftHours(draft=null) {
  if(!$("shift-use").checked)return {hours:null,shifts:[]};
  const pairs=shiftRows().filter(row=>!row.hidden).slice(0,draft?draft.index+1:2).map((row,i)=>({
    start:row.querySelector(".shift-start").value,end:draft?.index===i?draft.end:row.querySelector(".shift-end").value,
    ...(i===1&&$("shift-next-day").value==="next"?{nextDay:true}:{})
  }));
  if(pairs[1]&&(pairs[1].start||pairs[1].end)&&!pairs[0].start&&!pairs[0].end)return {error:"Completa los horarios del primer turno antes del segundo."};
  const shifts=pairs.filter(pair=>pair.start||pair.end);
  return {...summarizeShifts(shifts,{explicitSecondDay:true}),shifts};
}
function setSecondShift(open) {
  $("shift-two").hidden=!open;
  $("shift-next-label").hidden=!open;
  $("add-shift").checked=open;
}
function paintShiftTotal() {
  // Mirror the native value on touch devices, where the internal time layout
  // differs between browsers. The input remains the editable source of truth.
  for(const input of $("shift-rows").querySelectorAll(".shift-time-box > input")){
    input.nextElementSibling.textContent=input.value||"--:--";
  }
  const result=shiftHours(), hours=$("h"), manual=!result.error&&result.hours===null;
  if(!manual&&manualShiftHours===null)manualShiftHours=hours.value;
  if(manual&&manualShiftHours!==null){hours.value=manualShiftHours;manualShiftHours=null;}
  if(!manual)hours.value=result.error?"":String(result.hours).replace(".",",");
  hours.readOnly=!manual;
  // Hours already appear in the main field; use this line only for validation.
  $("shift-total").hidden=!result.error;
  $("shift-total").textContent=result.error||"";
  return result;
}
function loadShiftTimes(record) {
  $("shift-now-status").textContent="";
  manualShiftHours=null;
  const result=summarizeShifts(record.shifts??[]), rows=shiftRows();
  const use=Boolean(result.spans?.length);
  $("shift-use").checked=use;
  $("shift-rows").hidden=!use;
  // Show the actual day even when an older record did not save the +1 flag.
  $("shift-next-day").value=result.spans?.[1]?.a>=1440?"next":"same";
  setSecondShift((result.spans?.length||0)>1);
  for(const [i,row] of rows.entries()){
    row.querySelector(".shift-start").value=result.spans?.[i]?.start||"";
    row.querySelector(".shift-end").value=result.spans?.[i]?.end||"";
  }
  if(use)$("shift-rows").closest("details").open=true;
  paintShiftTotal();
}
$("shift-use").onchange=()=>{$("shift-rows").hidden=!$("shift-use").checked;paintShiftTotal();};
$("add-shift").onchange=()=>{setSecondShift($("add-shift").checked);paintShiftTotal();};
$("shift-rows").onclick=event=>{
  const button=event.target.closest(".shift-now");
  if(!button){
    const input=event.target.closest('.shift-time-box > input[type="time"]');
    if(input&&matchMedia("(pointer:coarse)").matches){
      try { input.showPicker?.(); } catch { /* Native tap still handles selection. */ }
    }
    return;
  }
  const row=button.closest(".shift-row"), index=row.id==="shift-two"?1:0;
  const start=row.querySelector(".shift-start"), arrival=row.querySelector(".shift-end");
  const now=new Date(), day=$("f").value, pad=n=>String(n).padStart(2,"0");
  const announce=text=>{$("shift-now-status").textContent=text;msg(text);};
  const offset=(civilSerial(iso(now))-civilSerial(day))/86400000;
  if(!motoDate(day)||(offset!==0&&offset!==1))return announce("Para una jornada de otra fecha, escribe la hora de llegada manualmente.");
  if(!start.value){start.focus();return announce("Indica la hora de salida antes de tocar Ahora.");}
  const end=pad(now.getHours())+":"+pad(now.getMinutes());
  const draft=shiftHours({index,end});
  if(draft.error)return announce(draft.error);
  const span=draft.spans?.[index], minute=offset*1440+now.getHours()*60+now.getMinutes();
  // A manual time can cross midnight; "Ahora" must end on today's actual date.
  if(!span||span.b!==minute){
    return announce(offset===0?"La hora actual no es posterior a la salida de ese turno. Revisa el horario.":"La hora actual no coincide con el día de llegada. Revisa la fecha o escribe la llegada manualmente.");
  }
  arrival.value=end;
  arrival.dispatchEvent(new Event("input",{bubbles:true}));
  $("shift-now-status").textContent="Llegada del turno "+(index+1)+": "+now.toLocaleTimeString("es-CO",{hour:"numeric",minute:"2-digit"})+".";

};
$("shift-rows").addEventListener("input",paintShiftTotal);
$("shift-rows").addEventListener("change",paintShiftTotal);
function journeyShiftHistory(record) {
  const result=summarizeShifts(record?.shifts??[]);
  return result.spans?.map((span,i)=>'<small class="journey-shift-history">Jornada '+(i+1)+': '+shiftRange(span)+'</small>').join("")||"";
}
function updateDayValue() {
  const total = Array.from($("approws").querySelectorAll("input")).reduce((sum, input) => sum + money(input.value), 0);
  $("day-value").textContent = cop(total);
}
$("approws").oninput = ()=>{updateDayValue();updateJourneyCommissionFields(false)};
function updateJourneySaveState(){var f=$("f").value||iso(new Date()),saved=S.d.some(function(x){return x.f===f});$("addD").textContent=saved?"Actualizar jornada":"Guardar jornada";$("journey-save-note").hidden=!saved; $("journey-save-note").textContent="Las plataformas ya registradas conservan su comisión original o te piden confirmarla. Una plataforma nueva en la jornada usa su tarifa actual."}
function loadDay(){var f=$("f").value,k=S.k[f]||{},lk=0,lh=0,xx=S.x[f]||{},incomeByApp=Object.create(null);S.d.forEach(function(x){if(x.f!=f)return;if(!x.day){lk+=x.km;lh+=x.h}incomeByApp[x.app]=(incomeByApp[x.app]||0)+x.ing});APPS.forEach(function(a){$("i_"+a).value=moneyField(incomeByApp[a]||"")});setExtraJourneyApps(Array.from($("journey-extra-fields").querySelectorAll("input")).some(input=>money(input.value)>0));$("km").value=k.km||lk||"";$("h").value=(k.h??lh)?String(k.h??lh).replace(".",","):"";loadShiftTimes(k);$("xp").value=moneyField((xx.bon||0)+(xx.prop||0)+(xx.otr||0)||"");updateDayValue();updateJourneySaveState();updateJourneyCommissionFields(true)}
$("addD").onclick=function(){
  const f=$("f").value||iso(new Date()),updating=S.d.some(x=>x.f===f);
  const shifts=paintShiftTotal();
  if(shifts.error){$("shift-rows").closest("details").open=true;return msg(shifts.error);}
  const km=parseMeasure($("km").value),h=parseMeasure($("h").value),extra=parseCOP($("xp").value);
  if(km===null||h===null||h>24||extra===null)return msg("Revisa los kilómetros, horas (máximo 24) e ingresos adicionales.");
  const rows=[];
  for(const [index,a] of APPS.entries()){
    const v=parseCOP($("i_"+a).value);
    if(v===null)return msg("Escribe el ingreso de "+a+" en pesos completos; ejemplo: 25.000.");
    if(!v)continue;
    const old=S.d.filter(x=>x.f===f&&x.app===a), choice=journeyCommissionChoice(old,v);
    if(choice==="unchanged"){
      rows.push(...old.map(row=>({...row,km:0,h:0,day:1})));
      continue;
    }
    const rule=choice==="new"?journeyCommissionRule(S.s,a):choice==="saved"?savedJourneyCommissionRule(old):null;
    let com=commissionUnderRule(rule,v);
    if(choice==="manual"){
      const input=$("journey-commission-"+index), raw=input.value.trim();
      updateJourneyCommissionFields(false);
      com=parseCOP(raw);
      if(!raw||com===null){input.focus();return msg("Confirma la comisión histórica de "+a+" (0 si no hubo).");}
    }
    rows.push({id:old.length===1?(old[0].id??uid()):uid(),f,app:a,ing:v,com,km:0,h:0,day:1,...(rule||{})});
  }
  if(!rows.length)return msg("Escribe lo que ganaste en al menos una app");
  const before=structuredClone(S),x=S.x[f];
  S.d=S.d.filter(x=>x.f!==f).concat(rows);S.k[f]={km,h,vehicleId:updating?(S.k[f]?.vehicleId||undefined):S.activeVehicleId,...(shifts.shifts.length?{shifts:shifts.shifts}:{})};
  if(!x||((x.bon||0)+(x.prop||0)+(x.otr||0))!==extra)S.x[f]={bon:0,prop:extra,otr:0};
  if(!commitEdit(before))return;
  all();updateJourneySaveState();updateJourneyCommissionFields(true);msg(updating?"Jornada actualizada":"Jornada guardada");
};
$("histI").onclick=function(e){var b=e.target.closest("button");if(!b)return;var f=b.dataset.f;if(b.dataset.a=="e"){$("journey-register-tab").click();$("f").value=f;loadDay();window.scrollTo(0,0);msg("Jornada cargada: edítala y guárdala");return}cdel(b,function(){const before=structuredClone(S);S.d=S.d.filter(function(y){return y.f!=f});delete S.k[f];delete S.x[f];if(!commitEdit(before))return;all();msg("Jornada borrada")})};
function renderAx(){$("apl").innerHTML=(S.ax||[]).map(function(a){var u=S.d.some(function(x){return x.app==a});return'<div class="item"><span>'+esc(a)+'</span>'+(u?'<span class="mute">con registros</span>':'<button type="button" class="x" data-icon="trash" data-a="'+esc(a)+'">Borrar</button>')+'</div>'}).join("")}
$("apa").onclick=function(){var n=$("apn").value.replace(/["'<>&]/g,"").trim();if(!n||APPS.indexOf(n)>-1){msg("Escriba un nombre nuevo");return}const before=structuredClone(S);if(!S.ax)S.ax=[];S.ax.push(n);if(S.s.com)S.s.com[n]=S.s.com[n]||0;if(!commitEdit(before))return;$("apn").value="";syncApps();buildDay();loadDay();all();msg("Aplicación agregada")};
$("apl").onclick=function(e){var b=e.target.closest("button");if(!b)return;var n=b.dataset.a;cdel(b,function(){const before=structuredClone(S);S.ax=S.ax.filter(function(x){return x!=n});if(!commitEdit(before))return;syncApps();buildDay();loadDay();all();msg("Aplicación borrada")})};
var DS=["Domingo","Lunes","Martes","Miércoles","Jueves","Viernes","Sábado"];
function weekdayIndex(date) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day).getDay();
}
function fd(f) {
  if (!motoDate(f)) return "";
  const [year, month, day] = f.split("-");
  return DS[weekdayIndex(f)] + " | " + day + " - " + month + " - " + year.slice(2);
}

function updateDateWeekday(input) {
  const hint = $(input.id + "-weekday");
  if (!hint) return;
  if(input.type==="month"){
    hint.textContent=/^\d{4}-(?:0[1-9]|1[0-2])$/.test(input.value)
      ? new Intl.DateTimeFormat("es-CO",{month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(input.value+"-01T12:00:00Z"))
      : "Elegir mes";
    return;
  }
  const date=input.value ? fd(input.value) : "Elegir fecha";
  hint.textContent=input.id==="f"&&input.value ? date.replace(/^([\p{L}]{3})[\p{L}]+/u,"$1").replace(/ - /g,"-") : date;
}
function setupDateWeekdays() {
  document.querySelectorAll('input[type="date"],input[type="month"]').forEach(input => {
    if(input.type!==input.getAttribute("type"))return; // keep the text fallback usable on older browsers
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
  document.querySelectorAll('input[type="date"],input[type="month"]').forEach(updateDateWeekday);
}
function dmy(f){return fd(f)}
// Caja only presents totals already used by Inicio and Finanzas; no entries are written here.
function renderCaja(o, monthlyCash){
  const items=[
    ["Neto operativo",o.neta,"No resta gastos personales"],
    ["Reserva sugerida",reserveBreakdown(o).dashboardTotal,"Estimación; no se descuenta"],
    ["Ingresos",o.ing,"Brutos del período"],
    ["Costos de operación",o.com+o.comb+o.mant+o.gas+o.fijos,"Incluye comisiones"]
  ];
  const today=iso(new Date());
  const monthLabel=new Intl.DateTimeFormat("es-CO",{month:"long",timeZone:"UTC"}).format(new Date(today+"T12:00:00Z"));
  $("imini").querySelector(".summary-net")?.remove();
  $("caja-hero").innerHTML='<article class="caja-current"><div class="caja-current-label"><h3 data-icon="wallet">Caja calculada</h3><span>'+esc(monthLabel)+' · hasta el día '+Number(today.slice(-2))+'</span></div><strong class="'+(monthlyCash<0?"neg":"")+'">'+cop(monthlyCash)+'</strong><p>Saldo inicial + ingresos − gastos y comisiones registrados.</p></article>';
  $("caja-kpis").innerHTML=items.map(([label,value,note])=>
    '<article class="card caja-kpi"><h3>'+esc(label)+'</h3><strong class="'+(value<0?'neg':'')+'">'+cop(value)+'</strong><small>'+esc(note)+'</small></article>'
  ).join("");
  const amounts=[["Gasolina",o.comb],["Comisiones",o.com],["Mantenimiento o desgaste",o.mant],["Otros y gastos fijos",o.gas+o.fijos]].filter(([,n])=>Number.isFinite(n)&&n>0);
  const total=amounts.reduce((sum,[,n])=>sum+n,0);
  $("caja-cost-chart").innerHTML=amounts.length?amounts.map(([name,value])=>
    '<div class="caja-cost-row"><div><span>'+esc(name)+'</span><strong>'+cop(value)+'</strong></div><div class="caja-track" aria-hidden="true"><span style="width:'+(100*value/total).toFixed(2)+'%"></span></div></div>'
  ).join(""):'<p class="mute">Todavía no hay costos para mostrar en este período.</p>';
}
function renderIni(){
updateWeekLabels();
const period=rng(IP,"i"),o=calc(period),now=new Date(),today=iso(now),month=today.slice(0,7);
const activityLabels={hoy:"Actividad de hoy",semana:"Actividad de la semana hasta hoy",cal:"Actividad del mes",cus:"Actividad del rango"};
$("home-activity-label").textContent=activityLabels[IP]||"Actividad del período";
const dateLabel=value=>String(value||"").split("-").slice(1).reverse().join("/");
$("home-activity-date").textContent=period[0]===period[1]?dateLabel(period[0]):dateLabel(period[0])+" – "+dateLabel(period[1]);
const monthTotals=calc([month+"-01",today,1]),todayTotals=calc([today,today,1]);
const goalProjection=dailyGoalProjection(month,monthTotals);
const accumulated=openingBalance(month)+monthTotals.cashMovement-todayTotals.cashMovement;
const available=accumulated+todayTotals.cashMovement;
$("balance-before").textContent=cop(accumulated);
$("balance-today").textContent=cop(todayTotals.cashMovement);
$("in").textContent=cop(available);
$("in").className="big balance-value "+(available>=0?"pos":"neg");
var goalPanel=$("home-goal-progress"),showGoalProgress=today>=period[0]&&today<=period[1],goalTarget=goalProjection.targetMin,goalEarned=todayTotals.ing,goalProgress=Math.min(100,goalTarget>0?goalEarned/goalTarget*100:0),goalRemaining=Math.max(0,goalTarget-goalEarned),goalComplete=goalEarned>=goalTarget;
goalPanel.hidden=!showGoalProgress;
if(showGoalProgress){goalPanel.className="goal-progress-strip"+(goalComplete?" is-complete":"");goalPanel.innerHTML='<div class="goal-progress-heading"><span>Progreso de hoy · meta mínima · '+Math.round(goalProgress)+'%</span><strong>'+cop(goalTarget)+'</strong></div><div class="goal-progress-bar" role="progressbar" aria-label="Progreso de la meta diaria mínima" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(goalProgress)+'"><span style="width:'+goalProgress+'%"></span></div><small>'+(goalComplete?'Meta alcanzada · superaste la meta por '+cop(goalEarned-goalTarget):'Llevas '+cop(goalEarned)+' · faltan '+cop(goalRemaining))+'</small>'}
renderWallet(available);
renderPaymentPlan();
if (!$("opening-editor").open) refreshOpening();
const inPeriod=date=>date>=period[0]&&date<=period[1];
const motorcycle=(S.g||[]).filter(record=>inPeriod(record.f)).reduce((total,record)=>total+Number(record.v||0),0);
const personal=(S.b?.e||[]).filter(record=>inPeriod(record.f)).reduce((total,record)=>total+Number(record.v||0),0);
const expenses=motorcycle+personal+o.com;
const incomePerHour=o.h>0?cop(o.ing/o.h):"—";
const incomePerKm=o.km>0?cop(o.ing/o.km):"—";
const motorcycleRecords=(S.g||[]).filter(record=>inPeriod(record.f));
const personalRecords=(S.b?.e||[]).filter(record=>inPeriod(record.f));
const recentExpenseRows=(records,emptyLabel)=>{
  const ordered=records.slice().sort((a,b)=>String(b.f||"").localeCompare(String(a.f||""))||(Number(b.id)||0)-(Number(a.id)||0));
  if(!ordered.length)return '<p class="home-expense-empty">'+emptyLabel+'</p>';
  const rows=ordered.slice(0,5).map(record=>{
    const date=dateLabel(record.f),note=record.d||record.n||"";
    return '<div class="home-expense-line"><span><b>'+esc(record.c||"Sin categoría")+'</b><small>'+date+(note?' · '+esc(note):"")+'</small></span><strong>'+cop(Number(record.v)||0)+'</strong></div>';
  }).join("");
  return rows+(ordered.length>5?'<p class="home-expense-more">+'+(ordered.length-5)+' más · Ver movimientos para consultar todos</p>':"");
};
const commissionRecords=[...new Set((S.d||[]).filter(record=>inPeriod(record.f)).map(record=>record.f))]
  .map(date=>({f:date,c:"Comisiones de las apps",v:calc([date,date,1]).com}))
  .filter(record=>record.v>0).sort((a,b)=>b.f.localeCompare(a.f));
const expenseGroup=(label,amount,rows)=>'<details class="home-expense-group"><summary><span>'+label+'</span><b>'+cop(amount)+'</b></summary><div class="home-expense-list">'+rows+'</div></details>';
const homeExpenseDetails=
  expenseGroup("Moto",motorcycle,recentExpenseRows(motorcycleRecords,"Sin gastos de moto en este período."))+
  expenseGroup("Personales",personal,recentExpenseRows(personalRecords,"Sin gastos personales en este período."))+
  expenseGroup("Comisiones",o.com,recentExpenseRows(commissionRecords,"Sin comisiones en este período."));

$("imini").innerHTML=
'<article class="card tile summary-tile metric-card summary-income"><h3>Ingreso bruto</h3><div class="num">'+cop(o.ing)+'</div><div class="summary-detail positive">✓ '+incomePerHour+' / h</div><div class="summary-detail highlight">● '+incomePerKm+' / km</div></article>'+
'<article class="card tile summary-tile metric-card summary-net"><h3>Neto operativo</h3><div class="num '+(o.neta<0?"neg":"pos")+'">'+cop(o.neta)+'</div><small class="summary-note">Bruto − comisiones − costos de moto. No resta gastos personales.</small></article>'+
'<article class="card tile summary-tile metric-card summary-expenses"><h3>Gastos</h3><div class="num">'+cop(expenses)+'</div><details class="home-expense-overview"><summary data-icon="receipt">Ver desglose</summary><div class="home-expense-details">'+homeExpenseDetails+'</div></details><button type="button" class="go summary-link" data-go="gas" data-icon="history">Ver movimientos</button></article>';
renderCaja(o,available);
$("home-journey").innerHTML='<h3>Jornada</h3><div class="num">'+Math.round(o.km)+' km<br>'+o.h.toLocaleString("es-CO",{maximumFractionDigits:1})+' h</div>';
const maintenance=(S.g||[]).filter(record=>inPeriod(record.f)&&motoGroup(record.c)==="maintenance").reduce((total,record)=>total+Number(record.v||0),0);
$("operating-summary").innerHTML=
'<article class="card tile summary-tile metric-card home-operating-tile"><h3>Gasolina</h3><div class="num">'+cop(o.gs)+'</div><small class="home-cost-label">Gastado</small><div class="home-cost-reserve">Reserva est. <b>'+cop(o.eg)+'</b></div></article>'+
'<article class="card tile summary-tile metric-card home-operating-tile"><h3>Mantenimiento</h3><div class="num">'+cop(maintenance)+'</div><small class="home-cost-label">Gastado</small><div class="home-cost-reserve">Reserva est. <b>'+cop(o.em)+'</b></div></article>';
var c=monthTotals,p=calc([iso(new Date(now.getFullYear(),now.getMonth()-1,1)),iso(new Date(now.getFullYear(),now.getMonth(),0)),1]);
$("icmp").innerHTML=row("Mes actual",cop(c.neta),c.neta>=0?"pos":"neg")+row("Mes anterior",cop(p.neta),p.neta>=0?"pos":"neg")+row("Diferencia",cop(c.neta-p.neta),c.neta>=p.neta?"pos":"neg");
$("ialert").innerHTML=oblAlerts();
const week=currentWeek(now),trendDays=[];
for(let index=0;index<7;index++){
  const date=new Date(week.start+"T00:00:00");date.setDate(date.getDate()+index);
  const dateISO=iso(date),daily=calc([dateISO,dateISO,1]);
  const motorcycleSpend=(S.g||[]).filter(record=>record.f===dateISO).reduce((sum,record)=>sum+Number(record.v||0),0);
  const personalSpend=(S.b?.e||[]).filter(record=>record.f===dateISO).reduce((sum,record)=>sum+Number(record.v||0),0);
  const dayLabel=new Intl.DateTimeFormat("es-CO",{weekday:"short"}).format(date).replace(".","").slice(0,2);
  trendDays.push({date:dateISO,label:dayLabel,income:daily.ing,expenses:motorcycleSpend+personalSpend+daily.com,net:daily.neta});
}
const trendScale=Math.max(1,...trendDays.map(day=>Math.max(day.income,day.expenses,Math.abs(day.net))));
const trendHeight=(value,maxHeight)=>value?Math.max(2,Math.round(Math.abs(value)/trendScale*maxHeight)):0;
const hasTrend=trendDays.some(day=>day.income||day.expenses||day.net);
$("weekly-trend-range").textContent=dateLabel(week.start)+" – "+dateLabel(week.end)+" · semana "+week.number;
const trendBars=trendDays.map((day,index)=>{
  const x=8+index*48,base=73,incH=trendHeight(day.income,39),expenseH=trendHeight(day.expenses,39),netH=trendHeight(day.net,24);
  const title=day.label+" "+dateLabel(day.date)+": ingresos "+cop(day.income)+", gastos "+cop(day.expenses)+", neto operativo "+cop(day.net);
  return '<g class="weekly-trend-day"><title>'+title+'</title>'+
    (incH?'<rect class="weekly-bar-income" x="'+x+'" y="'+(base-incH)+'" width="8" height="'+incH+'" rx="2"/>':'')+
    (expenseH?'<rect class="weekly-bar-expense" x="'+(x+11)+'" y="'+(base-expenseH)+'" width="8" height="'+expenseH+'" rx="2"/>':'')+
    (netH?'<rect class="'+(day.net<0?'weekly-bar-negative':'weekly-bar-net')+'" x="'+(x+22)+'" y="'+(day.net<0?base:base-netH)+'" width="8" height="'+netH+'" rx="2"/>':'')+
    '<text class="weekly-day-label" x="'+(x+15)+'" y="112" text-anchor="middle">'+day.label+'</text></g>';
}).join("");
$("home-week-trend").innerHTML=hasTrend?'<svg class="weekly-trend-svg" viewBox="0 0 350 120" role="img" aria-label="Ingresos en azul, gastos en naranja y neto operativo sobre o bajo la línea según sea positivo o negativo."><line class="weekly-trend-baseline" x1="3" y1="73" x2="347" y2="73"/>'+trendBars+'</svg>':'<p class="weekly-trend-empty">Registra una jornada o un gasto para ver la tendencia de esta semana.</p>';
}
function paymentDate(month,day){var p=month.split("-").map(Number),last=new Date(p[0],p[1],0).getDate();return iso(new Date(p[0],p[1]-1,Math.min(day,last)))}
// El periodo de la obligación no es la fecha contable del gasto.
function markedPayment(name,month){return (S.b.paidOutside||[]).find(x=>x.name===name&&x.month===month)}
function paymentLink(expense){return (S.b.paidOutside||[]).find(record=>record.expenseId!=null&&Number(record.expenseId)===Number(expense.id)&&record.name===expense.c)}
function expensePaymentMonth(expense,legacyLinks){
  return expense.paymentMonth||(legacyLinks?legacyLinks.get(Number(expense.id))?.[expense.c]:paymentLink(expense)?.month)||expense.f.slice(0,7);
}
function paymentState(name,month,today=iso(new Date())){
  const record=markedPayment(name,month),budget=Number(record?.budget??scheduledPaymentRule(name,month)?.budget??S.b.cat[name])||0;
  const links=new Map();
  for(const item of S.b.paidOutside||[]) if(item.expenseId!=null) links.set(Number(item.expenseId),{[item.name]:item.month});
  let spent=0, linked=false;
  for(const row of S.b.e||[]){
    if(row.c!==name||row.f>today||expensePaymentMonth(row,links)!==month)continue;
    spent+=Number(row.v)||0;
    if(record?.expenseId!=null&&Number(row.id)===Number(record.expenseId))linked=true;
  }
  const manualPaid=Boolean(record&&(record.expenseId==null||(linked&&spent>=budget)));
  const paidByExpenses=!manualPaid&&budget>0&&spent>=budget;
  return {budget,spent,manualPaid,paidByExpenses,paid:manualPaid||paidByExpenses,remaining:manualPaid?0:Math.max(0,budget-spent)};
}
function scheduledPaymentRule(name,month){
  const past=(S.b.payRuleHistory||[]).find(rule=>rule.name===name&&rule.from<=month&&month<rule.until);
  if(past)return past;
  const day=Number(S.b.payDays?.[name])||0,start=S.b.payStarts?.[name]||iso(new Date()).slice(0,7);
  return day&&month>=start?{day,budget:S.b.cat[name]}:null;
}
function plannedPaymentDate(name,month){
  const saved=markedPayment(name,month),rule=scheduledPaymentRule(name,month);
  if(saved?.dueDate)return saved.dueDate;
  return rule?paymentDate(month,rule.day):saved?month+"-01":"";
}
function paymentNames(){
  return [...new Set([...Object.keys(S.b.payDays||{}),...(S.b.payRuleHistory||[]).map(x=>x.name),...(S.b.paidOutside||[]).map(x=>x.name)])].filter(Boolean);
}
function paymentStatusLabel(record){
  if(!record)return "Marcado manualmente";
  return record.paidAt?"Pagado el "+fd(record.paidAt)+(Number.isFinite(record.amount)?" · "+cop(record.amount):""):"Marcado manualmente · fecha real no registrada";
}
var paymentPeriodOffset=1;
function renderPaymentPlan(){
  var today=iso(new Date()),todayWeek=currentWeek(),todayMonday=new Date(todayWeek.start+"T00:00:00"),firstMonday=new Date(todayMonday);
  firstMonday.setDate(firstMonday.getDate()-7);
  var periodCount=12,periods=[];
  for(var index=0;index<periodCount;index++){
    var start=new Date(firstMonday);start.setDate(start.getDate()+index*7);
    var end=new Date(start);end.setDate(end.getDate()+6);
    var week=currentWeek(start);
    periods.push({start:iso(start),end:iso(end),week:week.number,label:"SEM. "+week.number});
  }
  paymentPeriodOffset=Math.max(0,Math.min(paymentPeriodOffset,periods.length-1));
  var selected=periods[paymentPeriodOffset],payments=[],monthCursor=new Date(Number(selected.start.slice(0,4)),Number(selected.start.slice(5,7))-1,1),lastMonth=new Date(Number(selected.end.slice(0,4)),Number(selected.end.slice(5,7))-1,1);
  while(monthCursor<=lastMonth){
    var month=iso(monthCursor).slice(0,7);
    paymentNames().forEach(function(name){
      var date=plannedPaymentDate(name,month);if(!date||date<selected.start||date>selected.end)return;
      var state=paymentState(name,month,today);
      payments.push({name:name,month:month,date:date,amount:state.remaining,plannedAmount:state.budget,paid:state.paid,paidByExpenses:state.paidByExpenses});
    });
    monthCursor.setMonth(monthCursor.getMonth()+1);
  }
  payments.sort(function(a,b){return a.date.localeCompare(b.date)||a.name.localeCompare(b.name,"es")});
  $("payment-plan-heading").textContent="Próximos pagos · SEM. "+todayWeek.number;
  $("payment-periods").innerHTML=periods.map(function(period,index){return'<button type="button" class="payment-week-button'+(index===paymentPeriodOffset?' active':'')+'" data-period="'+index+'" aria-pressed="'+(index===paymentPeriodOffset)+'">'+esc(period.label)+'</button>'}).join("");
  var rangeStart=selected.start.split("-").slice(1).reverse().join("/"),rangeEnd=selected.end.split("-").slice(1).reverse().join("/");
  $("payment-plan-range").textContent="Semana "+selected.week+" · "+rangeStart+" – "+rangeEnd;
  function entry(x,checked){var diff=Math.round((Date.parse(x.date+"T00:00:00")-Date.parse(today+"T00:00:00"))/864e5),status=diff<0?"Venció hace "+(-diff)+(diff===-1?" día":" días"):diff===0?"Vence hoy":"Vence en "+diff+(diff===1?" día":" días"),amount=checked?x.plannedAmount:x.amount;return'<div class="payment-plan-entry'+(diff<0&&!checked?" overdue":"")+'"><div class="payment-plan-entry-top"><b>'+esc(x.name)+'</b><strong>'+(amount?cop(amount):"Sin monto asignado")+'</strong></div><div class="payment-plan-entry-bottom"><span>'+esc(fd(x.date))+' · '+status+(x.paidByExpenses?' · Cubierto con gastos registrados':'')+'</span><label class="payment-check"><input type="checkbox" data-payment-name="'+esc(x.name)+'" data-payment-month="'+x.month+'"'+(checked?" checked":"")+(x.paidByExpenses?' disabled title="El gasto registrado cubre el presupuesto de esta categoría"':'')+'> Pagado</label></div></div>'}
  var weekPayments=payments.filter(function(x){return x.date>=selected.start&&x.date<=selected.end}),due=weekPayments.filter(function(x){return!x.paid}),paid=weekPayments.filter(function(x){return x.paid}),total=due.reduce(function(sum,x){return sum+x.amount},0);
  var markup='<section class="payment-week"><div class="payment-week-heading"><b>SEMANA '+selected.week+'</b><strong>'+cop(total)+'</strong></div>'+(due.length?'<div class="payment-plan-list">'+due.map(function(x){return entry(x,false)}).join("")+'</div>':'<p class="payment-week-empty">Sin pagos pendientes.</p>')+(paid.length?'<details class="payment-plan-paid"><summary data-icon="check">Pagos cubiertos ('+paid.length+')</summary><div class="payment-plan-list">'+paid.map(function(x){return entry(x,true)}).join("")+'</div></details>':"")+'</section>';
  $("payment-plan-list").innerHTML=markup;
  renderPaymentHistory();
}
function renderPaymentHistory(){
  var list=$("payment-history-list"),filter=$("payment-history-filter").value||"all",today=iso(new Date()),currentMonth=today.slice(0,7),names=paymentNames().sort(function(a,b){return a.localeCompare(b,"es")});
  if(!names.length){$("payment-history-count").textContent="";$("payment-history-summary").textContent="";list.innerHTML='<p class="payment-history-empty">No hay pagos programados. Define los días de pago en el presupuesto para crear la lista.</p>';return}
  var knownMonths=(S.b.payRuleHistory||[]).map(rule=>rule.from).concat((S.b.paidOutside||[]).map(function(record){return String(record.month||"")})).concat((S.b.e||[]).filter(function(record){return names.includes(record.c)}).map(function(record){return expensePaymentMonth(record)})).filter(function(month){return /^\d{4}-\d{2}$/.test(month)}).sort();
  var historyStart=new Date(Number(currentMonth.slice(0,4)),Number(currentMonth.slice(5,7))-12,1),earliestMonth=knownMonths[0],firstMonth=earliestMonth&&earliestMonth<iso(historyStart).slice(0,7)?earliestMonth:iso(historyStart).slice(0,7),lastMonthDate=new Date(Number(currentMonth.slice(0,4)),Number(currentMonth.slice(5,7))+2,1),monthCursor=new Date(Number(firstMonth.slice(0,4)),Number(firstMonth.slice(5,7))-1,1),months=[];
  while(monthCursor<=lastMonthDate){months.push(iso(monthCursor).slice(0,7));monthCursor.setMonth(monthCursor.getMonth()+1)}
  var groups=[],paidTotal=0,pendingTotal=0,overdueTotal=0;
  months.forEach(function(month){
    var entries=names.flatMap(function(name){var date=plannedPaymentDate(name,month);if(!date)return [];var state=paymentState(name,month,today),overdue=!state.paid&&date<today,status=state.paid?"paid":overdue?"overdue":"pending";return [{name,month,date,state,status}]}).filter(function(entry){return filter==="all"||(filter==="paid"?entry.status==="paid":entry.status!=="paid")});
    if(!entries.length)return;
    var paidCount=entries.filter(function(entry){return entry.status==="paid"}).length,overdueCount=entries.filter(function(entry){return entry.status==="overdue"}).length,pendingCount=entries.filter(function(entry){return entry.status==="pending"}).length;
    paidTotal+=paidCount;overdueTotal+=overdueCount;pendingTotal+=pendingCount;
    var monthLabel=new Intl.DateTimeFormat("es-CO",{month:"long",year:"numeric"}).format(new Date(month+"-01T00:00:00"));
    var rows=entries.map(function(entry){
      var state=entry.state,status=entry.status,statusLabel=status==="paid"?"Pagado":status==="overdue"?"Vencido · pendiente":"Pendiente",method=state.manualPaid?paymentStatusLabel(markedPayment(entry.name,entry.month)):state.paidByExpenses?"Cubierto con gastos registrados":"Programado",amount=state.budget?cop(state.budget):"Sin monto asignado";
      return'<article class="payment-history-entry is-'+status+'"><div class="payment-history-entry-main"><div class="payment-history-entry-heading"><b>'+esc(entry.name)+'</b><span class="payment-history-badge">'+statusLabel+'</span></div><small>'+esc(fd(entry.date))+' · '+amount+'</small><small class="payment-history-method">'+method+'</small></div><label class="payment-check payment-history-check"><input type="checkbox" data-payment-name="'+esc(entry.name)+'" data-payment-month="'+entry.month+'"'+(state.paid?" checked":"")+(state.paidByExpenses?' disabled title="El gasto registrado cubre el presupuesto de esta categoría"':'')+'> Pagado</label></article>';
    }).join("");
    var monthSummary=paidCount+" pagados · "+(pendingCount+overdueCount)+" pendientes"+(overdueCount?" · "+overdueCount+" vencidos":"");
    groups.push('<details class="payment-history-month"'+(month===currentMonth?' open':'')+'><summary><span>'+esc(monthLabel)+'</span><small>'+monthSummary+'</small></summary><div class="payment-history-month-list">'+rows+'</div></details>');
  });
  $("payment-history-count").textContent="("+paidTotal+" pagados · "+(pendingTotal+overdueTotal)+" pendientes)";
  $("payment-history-summary").textContent="Vencido y pendiente: "+overdueTotal+" · Próximo y pendiente: "+pendingTotal+" · Pagado: "+paidTotal;
  list.innerHTML=groups.reverse().join("")||'<p class="payment-history-empty">No hay pagos para el filtro seleccionado.</p>';
}
$("payment-periods").onclick=function(event){var button=event.target.closest("button[data-period]");if(!button)return;paymentPeriodOffset=Number(button.dataset.period)||0;renderPaymentPlan();var active=$("payment-periods").querySelector(".active");if(active)active.scrollIntoView({block:"nearest",inline:"center"})};
$("payment-history-filter").onchange=renderPaymentHistory;
function updatePaymentStatus(event){
  const input=event.target.closest("input[data-payment-name]");
  if(!input||input.disabled)return;
  const name=input.dataset.paymentName,month=input.dataset.paymentMonth,today=iso(new Date());
  const current=markedPayment(name,month),dueDate=plannedPaymentDate(name,month);
  const state=paymentState(name,month,today);
  if(!dueDate||(input.checked&&state.paid)||(!input.checked&&!state.manualPaid)){renderPaymentPlan();return;}
  const before=structuredClone(S);
  const paid=(S.b.paidOutside||[]).filter(x=>x.name!==name||x.month!==month);
  if(input.checked){
    if(month>today.slice(0,7)){renderPaymentPlan();return msg("Registra el pago cuando llegue su mes; no se modificó el presupuesto.");}
    let expenseId=null;
    if(state.remaining>0){
      expenseId=uid();
      S.b.e.push({id:expenseId,f:today,c:name,v:state.remaining,paymentMonth:month,n:"Pago del periodo "+month+" confirmado el "+today});
    }
    paid.push({name,month,expenseId,dueDate,paidAt:today,amount:state.remaining,budget:state.budget});
  }else if(current?.expenseId!=null){
    S.b.e=S.b.e.filter(x=>Number(x.id)!==Number(current.expenseId));
  }
  S.b.paidOutside=paid;
  if(!commitEdit(before)){renderPaymentPlan();return}
  all();
  msg(input.checked?"Pago registrado con la fecha de hoy":"Pago devuelto a pendientes");
}
$("payment-plan-list").onchange=updatePaymentStatus;
$("payment-history-list").onchange=updatePaymentStatus;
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
function renderRes(){updateWeekLabels();const period=range();renderWeekdayProfit(period);var o=calc(period);renderDailyOperation(period,o);var s=S.s,km=o.km,h=o.h,op=o.comb+o.mant+o.gas+o.fijos,pk=function(x){return km>0?cop(x/km):"—"};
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
const {moto:motoReserve,total:totalReserve}=reserveBreakdown(o);
$("fnota").innerHTML =

  reserveLine("⛽ Para gasolina", o.eg, "Ya registrada: " + cop(o.gs)) +
  reserveLine("🏍️ Reserva estimada", motoReserve, "Desgaste de la operación " + cop(o.em) + "<br>Obligaciones de la moto activa " + cop(o.ob)) +
  reserveLine("Total para separar", totalReserve, km > 0 ? cop(totalReserve / km) + " por km" : "");
var ks=Object.keys(o.apps).sort(function(a,b){return(o.apps[b].ing-o.apps[b].com)-(o.apps[a].ing-o.apps[a].com)});
$("apps").innerHTML=ks.length?'<table><tr><th>App</th><th>Ingreso</th><th>Comisión</th><th>Neto</th></tr>'+ks.map(function(n){var a=o.apps[n];return'<tr><td>'+esc(n)+'</td><td>'+cop(a.ing)+'</td><td>'+cop(a.com)+'</td><td>'+cop(a.ing-a.com)+'</td></tr>'}).join("")+'</table>':'<p class="mute">Sin ingresos en este período.</p>'}
function renderJ(){
  var from=$("journey-from").value,to=$("journey-to").value,fs=[];
  S.d.forEach(function(x){if(x.f&&(!from||x.f>=from)&&(!to||x.f<=to)&&fs.indexOf(x.f)<0)fs.push(x.f)});
  fs.sort().reverse();
  if(!fs.length){$("histI").innerHTML='<p class="mute">'+(S.d.length?'No hay jornadas en este rango. Pulsa “Quitar filtros” para consultar el historial completo.':'Sin jornadas registradas.')+'</p>';return}
  var T={ing:0,com:0,cost:0,net:0,personal:0,available:0,k:0,h:0};
  fs.forEach(function(f){var o=calc([f,f,1]),cost=o.com+o.comb+o.mant+o.gas+o.fijos;T.ing+=o.ing;T.com+=o.com;T.cost+=cost;T.net+=o.neta;T.personal+=o.personal;T.available+=o.disponible;T.k+=o.km;T.h+=o.h});
  var h='<div class="journey-summary"><span>Jornadas: <b>'+fs.length+'</b></span><span>Ganancia neta: <b>'+cop(T.net)+'</b></span><span>Disponible tras gastos personales: <b>'+cop(T.available)+'</b></span><span>Km: <b>'+Math.round(T.k)+'</b></span><span>Horas: <b>'+T.h.toLocaleString("es-CO",{maximumFractionDigits:1})+'</b></span></div><div class="journey-table-wrap"><table class="jt"><thead><tr><th>Fecha</th><th>Ingreso bruto</th><th>Comisión</th><th>Costos moto</th><th>Ganancia neta</th><th>Gasto personal</th><th>Disponible</th><th>Km</th><th>Horas</th><th></th></tr></thead><tbody>';
  fs.forEach(function(f){var o=calc([f,f,1]),cost=o.com+o.comb+o.mant+o.gas+o.fijos;h+='<tr><td>'+fd(f)+'</td><td>'+cop(o.ing)+'</td><td>'+cop(o.com)+'</td><td>'+cop(cost)+'</td><td>'+cop(o.neta)+'</td><td>'+cop(o.personal)+'</td><td>'+cop(o.disponible)+'</td><td>'+Math.round(o.km)+'</td><td>'+o.h.toLocaleString("es-CO",{maximumFractionDigits:2})+journeyShiftHistory(S.k[f])+'</td><td><button type="button" class="x ic" data-icon="edit" data-a="e" data-f="'+f+'" aria-label="Editar jornada"></button><button type="button" class="x ic" data-icon="trash" data-f="'+f+'" aria-label="Borrar jornada"></button></td></tr>'});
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
function taxReference(){if(new Date().getFullYear()!==2026)return null;const m=S.mo||{},cc=Number(m.cc)||0,base=Number(m.avaluo)||0,rate=Number(m.tarifa??1.5);if(cc<=0)return null;if(cc<=125)return 0;if(base<=0||!Number.isFinite(rate)||rate<0||rate>100)return null;return Math.round(base*rate/100)}
function oblList(){var r=[];OBL.forEach(function(n){var d=obligationDate(n);if(!d)return;var k=OK[n],v=projectedValue(k);r.push({n:n,d:d,days:dd(d),v:v})});return r.sort(function(x,y){return x.days-y.days})}
function oblAlerts(){var l=oblList().filter(x=>x.days<=(Number(S.remindDays)||30)).slice(0,3),services=nextM().filter(function(x){return x.urg}).slice(0,3),T=0,h=l.map(function(x){T+=x.v;return'<div class="al"><div class="alh"><b>'+esc(obligationLabel(x.n))+'</b><span class="'+(x.days<=(Number(S.remindDays)||30)?"neg":"")+'">'+(x.days<0?"Vencida hace "+(-x.days)+(x.days==-1?" día":" días"):x.days==0?"Vence hoy":x.days==1?"Falta 1 día":"Faltan "+x.days+" días")+'</span></div><div class="mute">Vence: '+fd(x.d)+'</div><div>A pagar: <b>'+(x.v>0?cop(x.v):"sin valor")+'</b></div></div>'}).join("");h+=services.map(function(x){var status=[];if(x.left!=null&&S.mo.km)status.push(x.left<0?"Pasado por "+(-x.left)+" km":"Toca en "+x.left+" km");if(x.dleft!=null)status.push(x.dleft<0?"Vencido hace "+(-x.dleft)+" días":x.dleft===0?"Toca hoy":"Toca en "+x.dleft+" días");return'<div class="al"><div class="alh"><b data-icon="wrench">'+esc(x.c)+'</b><span class="neg">'+status.join(" · ")+'</span></div><div class="mute">Último servicio: '+fd(x.last)+' · '+x.lastKm+' km</div></div>'}).join("");if(!h)return'<p class="mute">Sin vencimientos próximos. Registra mantenimientos en Mi moto para activar recordatorios.</p>';return h+(T?'<div class="kv"><span>Reserva para obligaciones</span><b>'+cop(T)+'</b></div>':'')+'<button type="button" class="go sec" data-icon="moto" data-go="mot">Revisar Mi moto</button>'}
function obligationLabel(name){return name==="Tecnomecánica"?"Tecno":name}
function projectedValue(key) { const manual=S.ov?.[key];if(manual!=null&&Number(manual)>0)return Number(manual);if(key==="soat"){const q=soatReference();if(q!=null)return q}if(key==="imp"){const q=taxReference();if(q!=null)return q}return S.p27?.[key] ?? S.ob?.[key] ?? 0; }
function loadOb() {
  const name=$("obn").value;
  $("obv").value=obligationDate(name) || "";
  $("obb").value=cop(projectedValue(OK[name]));
  updateDateWeekday($("obv"));
}
// Solo presentation: the existing obligations and maintenance calculators remain authoritative.
function renderGarage(){
  const m=S.mo||{};
  $("garage-model").textContent=[m.marca,m.linea].filter(Boolean).join(" ")||"Mi garaje";
  $("garage-facts").textContent=[m.placa&&"Placa "+m.placa,m.color,Number(m.km)>0&&Number(m.km).toLocaleString("es-CO")+" km"].filter(Boolean).join(" · ")||"Guarda la ficha para identificar tu moto.";
  const rows=oblList().slice(0,2).map(x=>({
    title:x.n, tag:"Documento", icon:"shield",
    text:x.days<0?"Vencido hace "+(-x.days)+(x.days===-1?" día":" días"):x.days===0?"Vence hoy":"En "+x.days+(x.days===1?" día":" días"),
    alert:x.days<=(Number(S.remindDays)||30)
  }));
  const oil=oilForActive();
  const fk=n=>Number(n).toLocaleString("es-CO",{maximumFractionDigits:2});
  const details=$("garage-oil-progress"),servicePlan=oilService();
  $("garage-oil-edit").hidden=!servicePlan;
  if($("garage-oil-dialog").open)paintOilInterval();
  details.replaceChildren();
  if(oil){
    const status=document.createElement("strong"), note=document.createElement("p");
    const due=Number.isInteger(oil.months)&&oil.months>0?addCivilMonths(oil.last.f,oil.months):"";
    const remainingDays=due?Math.round((civilSerial(due)-civilSerial(iso(new Date())))/864e5):null;
    status.textContent=oil.left<0?"Pasado por "+fk(-oil.left)+" km":oil.left===0?"Ya toca el cambio de aceite":remainingDays!==null&&remainingDays<=0?"Ya toca por fecha · Restan "+fk(oil.left)+" km":"Faltan "+fk(oil.left)+" km";
    note.className="mute";
    note.textContent="Próximo a los "+fk(oil.next)+" km · Kilometraje de seguimiento: "+fk(oil.current)+" km. Se cuentan las jornadas posteriores a la última lectura del odómetro.";
    const plan=document.createElement("p");
    plan.className="mute";
    plan.textContent="Cada "+fk(oil.interval)+" km"+(due?" o "+oil.months+" "+(oil.months===1?"mes":"meses")+" · Fecha límite: "+dmy(due)+(remainingDays===0?" (hoy)":remainingDays<0?" (vencida por "+(-remainingDays)+" días)":" (faltan "+remainingDays+" días)"):" · Sin límite por meses");
    details.append(status,note,plan);
  }else{
    details.textContent=servicePlan?"Revisa el intervalo del cambio de aceite para calcular el próximo mantenimiento.":"Registra el último cambio en Mantenimiento → Aceite de motor para empezar el seguimiento.";
  }
  const upcoming=nextM().filter(x=>x.nd||(x.left!=null&&(x.oil||Number(m.km)>0)));
  const service=upcoming.find(x=>x.urg)||upcoming[0];
  if(service){
    const statuses=[];
    if(service.left!=null&&(service.oil||Number(m.km)>0))statuses.push(service.left<0?"Pasado "+(-service.left)+" km":service.left===0?"Toca ahora":"En "+service.left+" km");
    if(service.nd)statuses.push(service.dleft<0?"Pasado "+(-service.dleft)+(service.dleft===-1?" día":" días"):service.dleft===0?"Toca hoy":"En "+service.dleft+(service.dleft===1?" día":" días"));
    rows.push({title:service.c,tag:"Mantenimiento",icon:"wrench",text:statuses.join(" · "),alert:service.urg});
  }
  $("garage-deadlines").innerHTML=rows.length?rows.map(row=>'<div class="garage-deadline"><span aria-hidden="true" class="garage-deadline-icon" data-icon="'+row.icon+'"></span><div><b>'+esc(row.title)+'</b><small>'+row.tag+'</small></div><strong class="'+(row.alert?"is-due":"")+'">'+esc(row.text)+'</strong></div>').join(""):'<p class="mute">Sin fechas por mostrar. Registra tus documentos y mantenimientos para verlos aquí.</p>';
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
  const history=S.ohist||[];$("ob-history").innerHTML=history.length?history.slice().reverse().map(x=>'<div class="item"><div><b>'+esc(x.name)+'</b><div class="mute">'+fd(x.at)+' · vence '+(x.due?fd(x.due):'sin fecha')+' · '+cop(x.value)+'</div></div></div>').join(''):'<p class="mute">Al guardar nuevas fechas o valores, aquí quedará el historial de renovación por moto.</p>';
  renderGarage();
}
function toggleObEditor(open) {
  $("ob-editor").hidden=!open;
  $("edit-ob").setAttribute("aria-expanded",String(open));
  if(open) { loadOb(); $("obn").focus(); }
}
$("edit-ob").onclick=()=>toggleObEditor($("ob-editor").hidden);
$("obn").onchange=loadOb; $("ob-remind").onchange=()=>{
  const before=structuredClone(S);
  S.remindDays=Number($("ob-remind").value)||30;
  if(!commitEdit(before)){$("ob-remind").value=String(S.remindDays||30);return;}
  $("ialert").innerHTML=oblAlerts();msg("Aviso actualizado");
};
$("obs").onclick=()=>{
  const before=structuredClone(S),name=$("obn").value;
  const due=$("obv").value,value=money($("obb").value),key=OK[name],previousDate=S.doc[name]||"",previousValue=projectedValue(key);
  if(due!==previousDate||value!==previousValue){if(!Array.isArray(S.ohist))S.ohist=[];S.ohist.push({name:name,at:iso(new Date()),due:due,value:value,previousDue:previousDate,previousValue:previousValue})}
  S.doc[name]=due;
  if(!S.ov)S.ov={};S.ov[key]=value;
  if(!commitEdit(before))return; all(); toggleObEditor(false); msg("Obligación guardada");
};
buildBud();
/** Local backup format versioning and validation. A backup contains records, never credentials. */
const MOTO_BACKUP_FORMAT = "cuentas-de-moto";
const MOTO_BACKUP_LIMIT = 7 * 1024 * 1024;
const MOTO_FIELDS = new Set("s d g b k x gc ax mo doc p27 ov ohist m t dp iv pc cx ob vehicles activeVehicleId openingBalances wallets gKinds remindDays profile ts v3 v4 v5 v6 v7 clearedAt".split(" "));
const motoObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const motoDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
};
const motoAmount = value => ((typeof value === "number" || (typeof value === "string" && /^-?\d+(?:\.\d+)?$/.test(value))) && Number.isFinite(Number(value)) && Math.abs(Number(value)) <= Number.MAX_SAFE_INTEGER);
const validReceipt = value => typeof value==="string" && /^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(value);
const motoName = value => typeof value === "string" && value.trim() && value.length <= 500;
function backupFieldAllowed(name) {
  return !/^(?:__proto__|prototype|constructor|session|access.?token|refresh.?token|id.?token|password|contraseña|anon.?key|service.?role.?key|authorization|jwt|owner|cookie)$/i.test(name);
}
function backupSafeTree(value, depth=0, clean=false) {
  if (depth>25 || value===undefined || (typeof value==="number" && !Number.isFinite(value))) throw Error("El respaldo contiene datos no válidos.");
  if (Array.isArray(value)) return value.map(item=>backupSafeTree(item,depth+1,clean));
  if (!motoObject(value)) return value;
  return Object.fromEntries(Object.entries(value).flatMap(([field,val])=>{
    if (!backupFieldAllowed(field)) {
      if (clean) return [];
      throw Error("El archivo contiene campos que no pertenecen a un respaldo de registros.");
    }
    return [[field,backupSafeTree(val,depth+1,clean)]];
  }));
}
function cleanMotoBackupState(state) {
  const allowed = Object.fromEntries(Object.entries(state).filter(([field])=>MOTO_FIELDS.has(field)));
  if (motoObject(allowed.profile)) {
    const avatar=allowed.profile.avatar;
    allowed.profile = typeof avatar==="string" && /^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(avatar) ? {avatar} : {};
  }
  return backupSafeTree(allowed,0,true);
}
function validateMotoBackup(raw) {
  if (typeof raw!=="string" || !raw.trim() || raw.length>MOTO_BACKUP_LIMIT) throw Error("Pega un respaldo JSON de hasta 7 MB.");
  let json;
  try { json=JSON.parse(raw); } catch { throw Error("El texto no es un archivo JSON válido."); }
  if (motoObject(json) && Object.hasOwn(json,"format") && (json.format!==MOTO_BACKUP_FORMAT || json.version!==1)) throw Error("El formato o versión del respaldo no es compatible.");
  const state=backupSafeTree(json?.format===MOTO_BACKUP_FORMAT ? json.data : json);
  if (!motoObject(state) || !motoObject(state.s) || !Array.isArray(state.d) || !Array.isArray(state.g)) throw Error("Faltan el bloque de ajustes, los ingresos o los gastos.");
  if (Object.keys(state).some(key=>!MOTO_FIELDS.has(key))) throw Error("El respaldo contiene secciones no reconocidas.");
  // Normalize only unambiguous legacy omissions; reject an explicit out-of-range
  // value rather than replacing it and silently changing the financial record.
  const fieldNumber=(record,key,label,min=0,max=Number.MAX_SAFE_INTEGER,whole=false)=>{
    if(!Object.hasOwn(record,key))return;
    const raw=record[key],value=Number(raw);
    if(!motoAmount(raw)||value<min||value>max||(whole&&!Number.isSafeInteger(value)))
      throw Error(label+": campo "+key+" fuera del rango permitido.");
    record[key]=value;
  };
  const monthKey=value=>typeof value==="string"&&/^\d{4}-(0[1-9]|1[0-2])$/.test(value);
  const checkFields=(record,keys,rule,label)=>{
    if (!motoObject(record)) throw Error(label+": formato no válido.");
    for (const key of keys) if (record[key]!=null) {
      if(!rule(record[key]))throw Error(label+": campo "+key+" no válido.");
      if(rule===motoAmount)record[key]=Number(record[key]);
    }
  };
  const settingDefaults={galon:16500,kmgal:110,mant:130,fijos:0,dias:20,meta:1000};
  for(const [key,fallback] of Object.entries(settingDefaults)){
    if(!Object.hasOwn(state.s,key))state.s[key]=fallback;
    if(key==="kmgal"){
      fieldNumber(state.s,key,"Ajustes");
      if(state.s[key]<=0)throw Error("Ajustes: el rendimiento por galón debe ser mayor que cero.");
    }else if(key==="dias")fieldNumber(state.s,key,"Ajustes",1,31,true);
    else fieldNumber(state.s,key,"Ajustes",key==="meta"?1:0,Number.MAX_SAFE_INTEGER,true);
  }
  checkFields(state.s,["gmode","mmode","fmode"],x=>x==="real"||x==="calc","Ajustes");
  checkFields(state.s,["com","cf","cm"],motoObject,"Comisiones");
  for(const name of ["com","cf"]) if(state.s[name])
    for(const key of Object.keys(state.s[name]))fieldNumber(state.s[name],key,"Comisiones",0,name==="com"?100:Number.MAX_SAFE_INTEGER,name==="cf");
  if (state.s.cm) checkFields(state.s.cm,Object.keys(state.s.cm),x=>["fix","pct"].includes(x),"Comisiones");
  const requireList=(value,label)=>{if (value!==undefined && !Array.isArray(value)) throw Error(label+": se esperaba una lista.");return value||[];};
  const requireObject=(value,label)=>{if (value!==undefined && !motoObject(value)) throw Error(label+": se esperaba un objeto.");};
  const rows=(items,label,name,amount)=>requireList(items,label).forEach((entry,i)=>{
    const tag=label+" #"+(i+1);
    if (!motoObject(entry) || !motoDate(entry.f) || !motoName(entry[name]) || !motoAmount(entry[amount])) throw Error(tag+": revisa la fecha, la categoría o el importe.");
    fieldNumber(entry,amount,tag,0);
    for(const key of ["id","com","km","h","int","mes"])if(entry[key]!=null)
      fieldNumber(entry,key,tag,0,key==="h"?24:Number.MAX_SAFE_INTEGER,key==="id");
    if(label==="Ingreso"){
      // Some old exports have no commission amount; downstream already
      // distinguishes that from zero. Legacy missing km/h means no row detail.
      for(const key of ["km","h"])if(entry[key]==null)entry[key]=0;
      const mode=entry.commissionMode;
      if(mode!=null||entry.commissionValue!=null){
        if(!["pct","fix"].includes(mode)||!Object.hasOwn(entry,"commissionValue"))
          throw Error(tag+": falta el modo o valor de la comisión histórica.");
        fieldNumber(entry,"commissionValue",tag,0,mode==="pct"?100:Number.MAX_SAFE_INTEGER,mode==="fix");
      }
    }
    if(entry.receipt&&!validReceipt(entry.receipt))throw Error(tag+": la imagen del recibo no es válida.");
    if(entry.paymentMonth!=null&&!/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(entry.paymentMonth))throw Error(tag+": mes de obligación no válido.");
  });
  rows(state.d,"Ingreso","app","ing");
  rows(state.g,"Gasto de moto","c","v");
  const expenseIds=(items,label)=>{
    const used=new Set();
    for(const entry of items){
      if(entry.id==null&&!entry.m&&!entry.t&&!entry.paymentMonth)continue;
      if(!Number.isSafeInteger(entry.id)||entry.id<=0||used.has(entry.id))throw Error(label+": hay gastos con identificador no válido o duplicado.");
      used.add(entry.id);
    }
    let next=1;
    for(const entry of items)if(entry.id==null){
      while(used.has(next))next++;
      entry.id=next;used.add(next++);
    }
  };
  expenseIds(state.g,"Gastos de moto");
  for (const key of ["b","k","x","openingBalances","gKinds","ob","profile"]) requireObject(state[key],key);
  for (const key of ["gc","ax"]) if (requireList(state[key],key).some(x=>!motoName(x))) throw Error("Hay categorías o aplicaciones no válidas.");
  if ((state.ax||[]).some(x=>/["'<>&]/.test(x))) throw Error("El nombre de una aplicación añadida no es válido.");
  for (const key of ["k","x"]) for (const [day,record] of Object.entries(state[key]||{})) {
    if (!motoDate(day)) throw Error("Hay una fecha de jornada no válida.");
    if(!motoObject(record))throw Error("Jornada "+day+": formato no válido.");
    for(const field of key==="k"?["km","h"]:["bon","prop","otr"]){
      if(record[field]==null)record[field]=0;
      fieldNumber(record,field,"Jornada "+day,0,field==="h"?24:Number.MAX_SAFE_INTEGER);
    }
    if(key==="k"&&record.vehicleId!=null&&(!motoName(record.vehicleId)||record.vehicleId.length>128))throw Error("Jornada "+day+": identificador de moto no válido.");
    if(key==="k"&&Object.hasOwn(record,"shifts")){
      const check=summarizeShifts(record.shifts);
      if(check.error||!check.spans.length)throw Error("Jornada "+day+": horarios de turnos no válidos.");
      record.shifts=check.spans.map(({start,end,nextDay})=>({start,end,...(nextDay?{nextDay:true}:{})}));
      record.h=check.hours;
    }
  }
  if (state.b) {
    requireObject(state.b.cat,"Categorías del presupuesto");
    requireObject(state.b.payDays,"Días de pago");
    requireObject(state.b.payStarts,"Inicio de pagos");
    requireObject(state.b.goal,"Metas");
    for(const key of Object.keys(state.b.payDays||{}))fieldNumber(state.b.payDays,key,"Días de pago",0,31,true);
    for(const start of Object.values(state.b.payStarts||{}))
      if(!monthKey(start))throw Error("Inicio de pagos: mes no válido.");
    rows(state.b.e,"Gasto personal","c","v");
    expenseIds(state.b.e||[],"Gastos personales");
    for(const rule of requireList(state.b.payRuleHistory,"Historial de pagos programados")){
      if(!motoObject(rule)||!motoName(rule.name)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(rule.from)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(rule.until)||rule.from>=rule.until||!Number.isInteger(rule.day)||rule.day<1||rule.day>31||!motoAmount(rule.budget)||Number(rule.budget)<0)throw Error("Historial de pagos programados no válido.");
      rule.budget=Number(rule.budget);
    }
    for (const entry of requireList(state.b.paidOutside,"Pagos programados")) {
      if (!motoObject(entry) || !motoName(entry.name) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(entry.month)) throw Error("Hay un pago programado no válido.");
    }
    if (!state.b.cat) state.b.cat={};
    for(const key of Object.keys(state.b.cat))fieldNumber(state.b.cat,key,"Presupuesto");
    if(state.b.goal)for(const key of ["minKm","maxKm","minHour","maxHour","kmShift","hoursShift"]){
      fieldNumber(state.b.goal,key,"Metas");
      if(Object.hasOwn(state.b.goal,key)&&state.b.goal[key]<=0)throw Error("Metas: los valores deben ser mayores que cero.");
    }
    if (!state.b.e) state.b.e=[];
  }
  for (const [month,amount] of Object.entries(state.openingBalances||{})) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||!motoAmount(amount)) throw Error("Hay un saldo de apertura no válido.");
    state.openingBalances[month]=Number(amount);
  }
  const walletNames=new Set();
  for (const account of requireList(state.wallets,"Saldos")) {
    if (!motoObject(account) || !motoName(account.name) || !Object.hasOwn(account,"balance")) throw Error("Hay una cuenta de saldos no válida.");
    fieldNumber(account,"balance","Saldos",0,Number.MAX_SAFE_INTEGER,true);
    const normalized=account.name.trim().toLocaleLowerCase("es-CO");
    if(walletNames.has(normalized))throw Error("Saldos: hay cuentas duplicadas.");
    walletNames.add(normalized);
  }
  const vehicles=requireList(state.vehicles,"Motos");
  const ids=new Set();
  for (const vehicle of vehicles) {
    if (!motoObject(vehicle)||!motoName(vehicle.id)||ids.has(vehicle.id)) throw Error("Hay motos sin identificación o duplicadas.");
    ids.add(vehicle.id);
  }
  for (const vehicle of [state,...vehicles]) {
    for (const key of ["mo","doc","p27","ov","dp","iv","pc"]) requireObject(vehicle[key],key);
    // Older vehicle snapshots used an empty object for absent fields,
    // including these lists. It cannot contain actual records to lose.
    for(const key of ["m","t","ohist","cx"]){
      if(motoObject(vehicle[key])&&!Object.keys(vehicle[key]).length)vehicle[key]=[];
      if(vehicle!==state&&vehicle[key]===undefined)vehicle[key]=[];
    }
    rows(vehicle.m,"Mantenimiento","c","v");
    for (const row of requireList(vehicle.t,"Tanqueos")) if (!motoObject(row) || !motoDate(row.f)) throw Error("Hay un tanqueo no válido.");
    if (motoObject(vehicle.ohist) && !Object.keys(vehicle.ohist).length) vehicle.ohist=[];
    for (const entry of requireList(vehicle.ohist,"Renovaciones")) if (!motoObject(entry)||!motoName(entry.name)) throw Error("Hay una renovación no válida.");
    if (requireList(vehicle.cx,"Componentes").some(x=>!motoName(x))) throw Error("Hay un componente no válido.");
    checkFields(vehicle.mo||{},["placa","marca","linea","color"],x=>typeof x==="string","Ficha de moto");
    for(const key of ["cc","km","avaluo","tarifa"])
      if(vehicle.mo?.[key]!=null)fieldNumber(vehicle.mo,key,"Ficha de moto",0,key==="tarifa"?100:Number.MAX_SAFE_INTEGER,["km","avaluo"].includes(key));
    for(const key of ["p27","ov","ob"])for(const field of ["soat","tec","imp","seg"])
      if(vehicle[key]?.[field]!=null)fieldNumber(vehicle[key],field,"Obligaciones");
    for(const [name,record] of Object.entries(vehicle.iv||{})){
      if(!motoObject(record))throw Error("Intervalo de mantenimiento no válido: "+name+".");
      for(const key of ["km","mes"])if(record[key]!=null)fieldNumber(record,key,"Intervalos");
    }
    for(const [name,record] of Object.entries(vehicle.pc||{})){
      if(!motoObject(record))throw Error("Cotización no válida: "+name+".");
      for(const key of ["rmin","rmax","lmin","lmax"])if(record[key]!=null)fieldNumber(record,key,"Repuestos");
    }
  }
  // Validate the avatar before any restore can render it outside the offline policy.
  if (state.profile?.avatar && (typeof state.profile.avatar!=="string" ||
      !/^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(state.profile.avatar))) throw Error("La foto del respaldo no es válida.");
  return state;
}
function motoBackupJSON(state) {
  return JSON.stringify({format:MOTO_BACKUP_FORMAT,version:1,exportedAt:new Date().toISOString(),data:cleanMotoBackupState(state)});
}
function downloadMotoFile(contents,type,name) {
  const url=URL.createObjectURL(new Blob([contents],{type}));
  const link=document.createElement("a");link.href=url;link.download=name;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function renderRestoredMoto() {
  fix();syncApps();buildBud();buildDay();loadDay();all();loadPartQuote();
  if (typeof renderProfileMenu==="function") renderProfileMenu();
}
let motoRestoreFileGeneration=0;
const motoRestoreKey=()=>currentBackupKey()+":restore";
function restoreMotoFromText(text) {
  let candidate;
  try { candidate=validateMotoBackup(text); }
  catch(error) { msg(error.message); return false; }
  if (busy || conflict || pendingReset) { msg("Espera la sincronización o resuelve el conflicto o borrado pendiente antes de restaurar.");return false; }
  const count=arr=>arr?.length||0;
  const scope=portable||!cloudUser?"en este dispositivo":"en este dispositivo y en tu cuenta al sincronizar";
  const summary=count(candidate.d)+" ingresos, "+count(candidate.g)+" gastos de moto, "+count(candidate.b?.e)+" gastos personales y "+(count(candidate.vehicles)||1)+" moto(s).";
  if (!confirm("Restaurar respaldo: "+summary+"\n\nSe reemplazarán los registros y ajustes "+scope+". Se conservará un respaldo local previo. ¿Continuar?")) return false;
  const previous=JSON.stringify(S), oldDirty=dirty, oldMigrated=settingsMigrated;
  try {
    localStorage.setItem(motoRestoreKey(),previous);
  } catch {
    msg("No pude guardar la copia previa. No se restauró nada.");
    return false;
  }
  // Stage, render and persist locally before starting any remote update.
  try {
    S=candidate;renderRestoredMoto();storeActiveVehicle();S.ts=Date.now();
    if (queueSave()!==true) throw Error("almacenamiento");
  } catch {
    S=JSON.parse(previous);dirty=oldDirty;settingsMigrated=oldMigrated;
    try { renderRestoredMoto(); } catch {}
    msg("No se pudo restaurar. Se conservaron tus datos anteriores.");
    return false;
  }
  $("imp").value="";
  msg("Respaldo restaurado. Puedes copiar la copia previa desde Ajustes.");
  return true;
}
$("exp").onclick=()=>copyT(motoBackupJSON(S));
$("impb").onclick=()=>restoreMotoFromText($("imp").value);
$("bk").onclick=()=>{
  try {const raw=localStorage.getItem(motoRestoreKey())||localStorage.getItem(currentBackupKey());
    if (raw) { copyT(motoBackupJSON(validateMotoBackup(raw))); return; }
  } catch {}
  msg("No hay un respaldo local anterior válido.");
};
const backupFileDownload=$("backup-json-download");
if (backupFileDownload) backupFileDownload.onclick=()=>downloadMotoFile(motoBackupJSON(S),"application/json;charset=utf-8","Cuentas-de-moto-respaldo-"+iso(new Date())+".json");
const backupFileInput=$("backup-json-file");
if (backupFileInput) backupFileInput.onchange=async()=>{
  const file=backupFileInput.files?.[0], generation=++motoRestoreFileGeneration, account=cloudUser?.id||null;
  backupFileInput.value="";
  if (!file) return;
  if (file.size>MOTO_BACKUP_LIMIT) { msg("El archivo supera 7 MB."); return; }
  try {
    const text=await file.text();
    if (generation!==motoRestoreFileGeneration||account!==(cloudUser?.id||null)) { msg("La cuenta cambió. Vuelve a elegir el archivo."); return; }
    restoreMotoFromText(text);
  } catch { msg("No se pudo leer el archivo JSON."); }
};





