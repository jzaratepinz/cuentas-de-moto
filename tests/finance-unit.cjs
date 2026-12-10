const assert=require('node:assert/strict');
const test=require('node:test');
const finance=require('../js/finance.js');

const date='2026-12-07',tomorrow='2026-12-08';
const settings={galon:16500,kmgal:110,mant:130,dias:20,fijos:0,gmode:'real',mmode:'real',fmode:'real',com:{Didi:30}};
const fixture={
  s:settings,
  d:[{f:date,app:'Didi',ing:100000,com:15000}],
  g:[{f:date,c:'Gasolina',v:20000},{f:date,c:'Mantenimiento',v:10000}],
  k:{[date]:{km:100,h:8}},x:{[date]:{bon:10000,prop:0,otr:0}},
  b:{cat:{},e:[{f:date,c:'Comida',v:9000},{f:tomorrow,c:'Comida',v:40000}]}
};
const dependencies={
  expenseGroup:group=>({Gasolina:'fuel',Mantenimiento:'maintenance'})[group]||'other',
  obligationValue:key=>key==='soat'?480000:0
};
const today=[date,date,1];
const calc=(state,range=today,overrides)=>finance.calculatePeriod(state,range,{...dependencies,...overrides});
function freeze(value){
  if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value)}
  return value;
}

test('net uses the saved historical commission and real operating costs but not personal expenses',()=>{
  const a=calc(freeze(structuredClone(fixture)));
  assert.equal(a.ing,110000);
  assert.equal(a.com,15000); // today's rate of 30% must not affect the historical entry
  assert.equal(a.neta,65000);
  assert.equal(a.personal,9000);
  assert.equal(a.disponible,56000);
  assert.deepEqual(a.apps.Didi,{ing:100000,com:15000,km:0,h:0});
});

test('cash uses the actual date window and opening carryover, not calculated operating costs or reserves',()=>{
  const state=structuredClone(fixture);
  state.s.gmode=state.s.mmode='calc';
  const a=calc(state);
  assert.equal(a.neta,67000); // estimated fuel/desgaste differ from amounts paid
  assert.equal(a.cashMovement,56000);
  const balances={'2026-12':70000};
  const format=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const open=month=>finance.calculateOpeningBalance(balances,month,format,(start,end)=>calc(state,[start,end]).cashMovement);
  assert.equal(open('2026-12')+a.cashMovement,126000);
  assert.equal(open('2027-01'),86000); // December closes after the later $40k record.
  assert.equal(calc(state,[date,tomorrow],{dates:new Set([date])}).cashMovement,56000);
});

test('estimated fuel, wear and obligations form a separate reserve',()=>{
  const a=calc(fixture);
  assert.deepEqual([a.eg,a.em,a.ob],[15000,13000,2000]);
  assert.deepEqual(finance.reserveBreakdown(a),{moto:15000,total:30000,dashboardTotal:30000});
  const withNoObligation=calc(fixture,today,{obligationValue:()=>0});
  assert.equal(finance.reserveBreakdown(withNoObligation).total,28000);
  assert.equal(a.cashMovement,withNoObligation.cashMovement);
});

test('journey commission correction preserves a saved percentage or fixed fee and blocks assumptions on legacy rows',()=>{
  const pct=[{ing:100000,com:15000,commissionMode:'pct',commissionValue:15}];
  assert.equal(finance.journeyCommissionChoice(pct,120000),'saved');
  assert.equal(finance.commissionUnderRule(finance.savedJourneyCommissionRule(pct),120000),18000);
  assert.equal(finance.commissionUnderRule(finance.journeyCommissionRule(settings,'Didi'),120000),36000);
  const fixed=[{ing:100000,com:17000,commissionMode:'fix',commissionValue:17000}];
  assert.equal(finance.commissionUnderRule(finance.savedJourneyCommissionRule(fixed),120000),17000);
  assert.equal(finance.journeyCommissionChoice([{ing:100000,com:15000}],120000),'manual');
  assert.equal(finance.journeyCommissionChoice([{ing:100000,com:null}],120000),'manual');
  assert.equal(finance.journeyCommissionChoice([{ing:100000,com:0}],120000),'zero');
  assert.equal(finance.journeyCommissionChoice([{ing:100000,com:15000}],100000),'unchanged');
});

test('legacy fixed commission remains once per app/day when stored commission is missing',()=>{
  const state=structuredClone(fixture);
  state.s.cm={Didi:'fix'};state.s.cf={Didi:17000};
  state.d=[
    {f:date,app:'Didi',ing:10000},{f:date,app:'Didi',ing:20000},
    {f:tomorrow,app:'Didi',ing:30000}
  ];
  assert.equal(calc(state).com,17000);
  assert.equal(calc(state,[date,tomorrow]).com,34000);
});

test('daily goal keeps its fallback range ordered and knows when no fee can be estimated',()=>{
  const state=structuredClone(fixture);
  state.s.meta=2500;
  const noHistory={apps:{},com:0};
  const goal=finance.calculateDailyGoal(state,['Didi'],noHistory);
  assert.deepEqual([goal.targetMin,goal.targetMax],[220000,220000]);
  assert.equal(goal.commissionPct,30);
  state.s.cm={Didi:'fix'};state.s.cf={Didi:17000};
  assert.equal(finance.calculateDailyGoal(state,['Didi'],noHistory).netMin,null);
  state.b.goal={app:'Didi'};
  const fixed=finance.calculateDailyGoal(state,['Didi'],noHistory);
  assert.equal(fixed.commissionMin,17000);
  assert.equal(fixed.commissionMax,17000);
});
