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

test('unknown or invalid costs never produce an optimistic target, explicit zero for optional costs works',()=>{
 const d=[{ing:100000,com:10000,km:50,h:5}];
 const setup={target:150000,parking:5000,other:3000,gasKm:150,reserveKm:130};
 for(const reserveKm of [undefined,null,0,-10,NaN,Infinity])assert.deepEqual(f.planOperation(d,{...setup,reserveKm}),{ok:false,reason:'maintenance'});
 for(const parking of [undefined,null,-10,NaN,Infinity])assert.deepEqual(f.planOperation(d,{...setup,parking}),{ok:false,reason:'parking'});
 for(const other of [undefined,null,-10,NaN,Infinity])assert.deepEqual(f.planOperation(d,{...setup,other}),{ok:false,reason:'other'});
 const zero=f.planOperation(d,{...setup,parking:0,other:0});
 assert.equal(zero.ok,true);assert.equal(zero.km,99);assert.equal(zero.gross,198000);assert.equal(zero.reserve,12870);
 assert(zero.gross-zero.fuel-zero.reserve-zero.commission>=150000);
});
