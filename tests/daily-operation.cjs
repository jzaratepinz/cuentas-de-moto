const {test}=require('node:test'), assert=require('node:assert/strict');
const f=require('../js/finance');
test('cash categories and weighted target with fixed and percentage commission history',()=>{
 const source=[{c:'Gasolina',v:12000},{c:'Parqueadero',v:4000},{c:'Parking centro',v:2000},{c:'Aceite',v:8000},{c:'Peajes',v:3000}];
 const actual=f.operationExpenses(source,c=>({Gasolina:'fuel',Aceite:'maintenance'})[c]||'other');
 assert.deepEqual(actual,{fuel:12000,parking:6000,maintenance:8000,other:3000,total:29000});
 const plan=f.planOperation([{ing:100000,com:10000,km:60,h:3},{ing:80000,com:8000,km:40,h:2},{ing:99000,com:9999,km:0,h:3}],{target:150000,parking:5000,other:3000,gasKm:150,reserveKm:130});
 assert.equal(plan.km,118); assert.equal(plan.gross,212400);assert.equal(plan.hours,5.9);assert.equal(plan.fuel,17700);assert.equal(plan.reserve,15340);assert.equal(plan.sample,2);
 assert(plan.gross-plan.fuel-plan.reserve-plan.commission-8000>=150000);
});
test('missing kilometers, blank fuel and negative margin never return invented targets',()=>{
 const setup={target:100000,parking:0,other:0,gasKm:500,reserveKm:200};
 assert.equal(f.planOperation([] ,setup).reason,'sample');
 assert.equal(f.planOperation([] ,{...setup,gasKm:null}).reason,'fuel');
 assert.equal(f.planOperation([{ing:10000,com:5000,km:20,h:2}],setup).reason,'margin');
 const plan=f.planOperation([{ing:100000,com:10000,km:20,h:0}],setup);
 assert.equal(plan.hours,null);
});
