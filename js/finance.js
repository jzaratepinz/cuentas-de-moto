/* Financial rules independent of DOM, persistence, and networking. */
const MotoFinance = (() => {
  "use strict";
  function currentCommission(settings, app, income) {
    return Math.max(0,(settings.cm?.[app]==="fix" ? Number(settings.cf?.[app])||0 : income*(Number(settings.com?.[app])||0)/100));
  }
  // Store the commission rule alongside the paid amount so edits cannot apply today's settings to a past journey.
  function journeyCommissionRule(settings, app) {
    const commissionMode=settings.cm?.[app]==="fix"?"fix":"pct";
    const commissionValue=commissionMode==="fix"?currentCommission(settings,app,0):currentCommission(settings,app,100);
    return {commissionMode,commissionValue};
  }
  function savedJourneyCommissionRule(rows) {
    // A legacy aggregate can contain several separate fees; the original rule is only certain for one row.
    if(rows.length!==1)return null;
    const {commissionMode,commissionValue}=rows[0];
    if((commissionMode==="fix"&&Number.isSafeInteger(commissionValue)&&commissionValue>=0)||
       (commissionMode==="pct"&&Number.isFinite(commissionValue)&&commissionValue>=0&&commissionValue<=100)){
      return {commissionMode,commissionValue};
    }
    return null;
  }
  function journeyCommissionChoice(rows, income) {
    if(!rows.length)return "new";
    if(rows.reduce((sum,x)=>sum+(Number(x.ing)||0),0)===income)return "unchanged";
    if(savedJourneyCommissionRule(rows))return "saved";
    if(rows.every(x=>x.com!=null&&Number(x.com)===0))return "zero";
    return "manual";
  }

  function calculatePeriod(state, range, {dates,expenseGroup,obligationValue}){
    const r=range,s=state.s;
    const included = f => f>=r[0] && f<=r[1] && (!dates || dates.has(f));
    var d=state.d.filter(function(x){return included(x.f)});
    var g=state.g.filter(function(x){return included(x.f)});
    var sn={},o={ing:0,com:0,km:0,h:0,gas:0,apps:Object.create(null)};
    d.forEach(function(x){var kk=x.f+x.app,c;if(x.com!=null)c=Number(x.com)||0;else if(s.cm&&s.cm[x.app]=="fix"){c=sn[kk]?0:((s.cf&&s.cf[x.app])||0);sn[kk]=1}else c=x.ing*((s.com&&s.com[x.app])||0)/100;o.ing+=Number(x.ing)||0;o.com+=c;o.km+=Number(x.km)||0;o.h+=Number(x.h)||0;
      var a=o.apps[x.app]||(o.apps[x.app]={ing:0,com:0,km:0,h:0});a.ing+=Number(x.ing)||0;a.com+=c;a.km+=Number(x.km)||0;a.h+=Number(x.h)||0});
    Object.keys(state.k||{}).forEach(function(f){if(included(f)){o.km+=state.k[f].km;o.h+=state.k[f].h}});Object.keys(state.x||{}).forEach(function(f){if(included(f))o.ing+=state.x[f].bon+state.x[f].prop+state.x[f].otr});o.comb=s.kmgal>0?o.km/s.kmgal*s.galon:0;
    o.mant=o.km*s.mant;
    var gs=0,ms=0,fs=0;o.cats=Object.create(null);g.forEach(function(x){const group=expenseGroup(x.c);if(group==="fuel")gs+=x.v;else if(group==="maintenance")ms+=x.v;else if(group==="fixed")fs+=x.v;else{o.gas+=x.v;o.cats[x.c]=(o.cats[x.c]||0)+x.v}});o.eg=o.comb;o.em=o.mant;o.gs=gs;if(s.gmode=="real")o.comb=gs;if(s.mmode=="real")o.mant=ms;
    var dw={};d.forEach(function(x){dw[x.f]=1});o.dias=Object.keys(dw).length;o.ef=s.fijos/(s.dias||20)*o.dias;o.fijos=s.fmode=="real"?fs:o.ef;o.ob=((["soat","tec","imp","seg"].reduce((sum,key)=>sum+obligationValue(key),0))/12)/(s.dias||20)*o.dias;
    o.neta=o.ing-o.com-o.comb-o.mant-o.gas-o.fijos;
    o.personal=(state.b?.e || []).reduce((total,gasto) =>
      included(gasto.f) ? total+gasto.v : total, 0);
    o.disponible=o.neta-o.personal;
    o.cashMovement=o.ing-o.com-g.reduce((sum,expense)=>sum+expense.v,0)-o.personal;
    return o}

  function calculateOpeningBalance(registeredBalances, month, formatDate, periodCashMovement) {
    const balances = registeredBalances || {};
    const anchor = Object.keys(balances).filter(key => key <= month).sort().pop();
    if (anchor === month) return Number(balances[anchor]) || 0;
    const [year, number] = month.split("-").map(Number);
    const previousEnd = formatDate(new Date(year, number - 1, 0));
    const movement = periodCashMovement(anchor ? anchor + "-01" : "0000-01-01", previousEnd);
    return (anchor ? Number(balances[anchor]) || 0 : 0) + movement;
  }

  function calculateDailyGoal(state, apps, stats){
    var goal=state.b.goal||{},goalMinKm=Number(goal.minKm??state.s.meta??1000),goalMinHour=Number(goal.minHour??14000),kmShift=Number(goal.kmShift??88),hoursShift=Number(goal.hoursShift??6);
    // Explicit invalid ranges are rejected when saved; also normalize older/default ranges when displayed.
    const goalMaxKm=Math.max(goalMinKm,Number(goal.maxKm??1600)),goalMaxHour=Math.max(goalMinHour,Number(goal.maxHour??30000));
    var budgetTotal=Object.values(state.b.cat||{}).reduce(function(sum,value){return sum+Number(value||0)},0),workDays=Math.max(1,Number(state.s.dias)||20),fixedDaily=budgetTotal/workDays;
    var fuelPerKm=(Number(state.s.galon)||0)/Math.max(1,Number(state.s.kmgal)||110),maintenancePerKm=Number(state.s.mant)||0;
    // Una meta por plataforma aplica su comisión exacta sin cambiar comisiones históricas.
    const app=apps.includes(goal.app)?goal.app:"", isFixed=app&&state.s.cm?.[app]==="fix";
    const fixedFee=isFixed?currentCommission(state.s,app,0):0;
    const rates=apps.filter(name=>state.s.cm?.[name]!=="fix").map(name=>Number(state.s.com?.[name])||0);
    const appRevenue=Object.values(stats.apps||{}).reduce((sum,item)=>sum+(Number(item.ing)||0),0);
    const commissionPct=isFixed?0:app?currentCommission(state.s,app,100):appRevenue>0?stats.com/appRevenue*100:rates.length?rates.reduce((a,b)=>a+b,0)/rates.length:0;
    const commissionLabel=isFixed?"Comisión fija · "+app:app?"Comisión de "+app:appRevenue>0?"Comisión estimada · histórico del mes":rates.length?"Comisión estimada · promedio porcentual":"Comisión sin estimar";
    const contributionPerKm=goalMinKm*(1-commissionPct/100)-fuelPerKm-maintenancePerKm;
    const commissionKnown=Boolean(app||appRevenue>0||rates.length);
    const requiredKm=commissionKnown&&contributionPerKm>0?Math.ceil((fixedDaily+fixedFee)/contributionPerKm):null,minimumKmShift=Math.max(kmShift,requiredKm||0);
    const fuelDaily=minimumKmShift*fuelPerKm,maintenanceDaily=minimumKmShift*maintenancePerKm,targetMin=Math.max(goalMinKm*minimumKmShift,goalMinHour*hoursShift),targetMax=Math.max(goalMaxKm*minimumKmShift,goalMaxHour*hoursShift);
    const commissionMin=isFixed?fixedFee:targetMin*commissionPct/100,commissionMax=isFixed?fixedFee:targetMax*commissionPct/100,dailyCosts=fixedDaily+fuelDaily+maintenanceDaily,netMin=targetMin-commissionMin-dailyCosts,netMax=targetMax-commissionMax-dailyCosts;
    return{goalMinKm:goalMinKm,goalMaxKm:goalMaxKm,goalMinHour:goalMinHour,goalMaxHour:goalMaxHour,kmShift:kmShift,hoursShift:hoursShift,budgetTotal:budgetTotal,workDays:workDays,fixedMonth:budgetTotal,fixedDaily:fixedDaily,fuelPerKm:fuelPerKm,maintenancePerKm:maintenancePerKm,commissionPct:commissionPct,commissionLabel,app,isFixed,commissionKnown,contributionPerKm:contributionPerKm,requiredKm:requiredKm,minimumKmShift:minimumKmShift,fuelDaily:fuelDaily,maintenanceDaily:maintenanceDaily,targetMin:targetMin,targetMax:targetMax,commissionMin:commissionMin,commissionMax:commissionMax,dailyCosts:dailyCosts,netMin:commissionKnown?netMin:null,netMax:commissionKnown?netMax:null};
  }

  // Cash costs come from the expense ledger, not from modeled costs or maintenance entries again.
  function operationExpenses(rows,expenseGroup){
    const o={fuel:0,parking:0,maintenance:0,other:0,total:0};
    for(const x of rows){
      const name=String(x.c||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
      const kind=expenseGroup(x.c);
      const key=/\b(parqueadero|parqueo|estacionamiento|parking)s?\b/.test(name)?"parking":
        kind==="fuel"||kind==="maintenance"?kind:"other";
      o[key]+=Number(x.v)||0;
      o.total+=Number(x.v)||0;
    }
    return o;
  }

  // Already-paid costs stay in the ledger; we only reserve each category's shortfall.
  function operationDayReserve({km,gasKm,reserveKm,parking,available,paid}){
    const hasKm=Number.isFinite(km)&&km>0;
    const amount=(n,p)=>n===null?null:Math.max(0,Math.round(n)-Math.round(Number(p)||0));
    const gas=amount(hasKm&&Number.isFinite(gasKm)&&gasKm>0?km*gasKm:null,paid.fuel);
    const maintenance=amount(hasKm&&Number.isFinite(reserveKm)&&reserveKm>0?km*reserveKm:null,paid.maintenance);
    const park=amount(Number.isFinite(parking)&&parking>=0?parking:null,paid.parking);
    const total=(gas??0)+(maintenance??0)+(park??0);
    return {gas,maintenance,park,total,remaining:Math.round(available)-total,complete:[gas,maintenance,park].every(n=>n!==null)};
  }

  // A weighted historical rate preserves the observed mix of percentage and fixed commissions.
  function planOperation(days,{target,parking,other,gasKm,reserveKm}){
    const no=reason=>({ok:false,reason});
    if(!Number.isFinite(target)||target<=0)return no("input");
    if(!Number.isFinite(gasKm)||gasKm<=0)return no("fuel");
    const eligible=days.filter(x=>Number.isFinite(x.km)&&x.km>0&&Number.isFinite(x.ing)&&x.ing>0&&Number.isFinite(x.com)&&x.com>=0);
    if(!eligible.length)return no("sample");
    // Unconfigured maintenance is not a zero-cost scenario, and absent expense inputs
    // are unknown rather than free. An explicitly entered parking/other zero is valid.
    if(!Number.isFinite(reserveKm)||reserveKm<=0)return no("maintenance");
    if(!Number.isFinite(parking)||parking<0)return no("parking");
    if(!Number.isFinite(other)||other<0)return no("other");
    const agg=eligible.reduce((a,x)=>{
      a.km+=x.km;a.gross+=x.ing;a.com+=x.com;
      if(Number.isFinite(x.h)&&x.h>0){a.timedKm+=x.km;a.h+=x.h;}
      return a;
    },{km:0,gross:0,com:0,timedKm:0,h:0});
    const grossPerKm=agg.gross/agg.km,commissionPerKm=agg.com/agg.km;
    const margin=grossPerKm-commissionPerKm-gasKm-reserveKm;
    if(!(margin>0))return no("margin");
    const km=Math.ceil((target+parking+other)/margin),gross=Math.ceil(km*grossPerKm);
    if(!Number.isSafeInteger(km)||!Number.isSafeInteger(gross))return no("margin");
    return {ok:true,sample:eligible.length,km,gross,commission:km*commissionPerKm,
      hours:agg.timedKm>0?km*agg.h/agg.timedKm:null,fuel:km*gasKm,reserve:km*reserveKm};
  }

  function commissionUnderRule(rule, income) {
    if (!rule) return 0;
    return rule.commissionMode==="fix" ? rule.commissionValue : Math.round(income*rule.commissionValue/100);
  }
  function reserveBreakdown(stats) {
    const moto=stats.em+stats.ob;
    // Keep the original order of operations in each display; the reserves never enter cash movement.
    return {moto,total:stats.eg+moto,dashboardTotal:stats.eg+stats.em+stats.ob};
  }
  return Object.freeze({
    calculatePeriod,calculateOpeningBalance,calculateDailyGoal,currentCommission,journeyCommissionRule,
    savedJourneyCommissionRule,journeyCommissionChoice,commissionUnderRule,reserveBreakdown,operationExpenses,planOperation,operationDayReserve
  });
})();
if (typeof module === "object" && module.exports) module.exports=MotoFinance;
