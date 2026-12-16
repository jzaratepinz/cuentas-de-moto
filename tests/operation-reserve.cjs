const assert=require('node:assert/strict'),{test}=require('node:test');
const {operationDayReserve}=require('../js/finance');
const data={km:100,gasKm:150,reserveKm:130,parking:7000,available:135000,paid:{fuel:0,maintenance:0,parking:5000}};
test('reserve is calculated for today separately from already-paid costs',()=>{
 assert.deepEqual(operationDayReserve(data),{gas:15000,maintenance:13000,park:2000,total:30000,remaining:105000,complete:true});
 assert.deepEqual(operationDayReserve({...data,available:109000,paid:{fuel:9000,maintenance:17000,parking:5000}}),
 {gas:6000,maintenance:0,park:2000,total:8000,remaining:101000,complete:true});
});
test('unknown costs remain unknown rather than becoming a zero budget',()=>{
 const a=operationDayReserve({...data,km:0,parking:null});assert.equal(a.complete,false);assert.equal(a.park,null);assert.equal(a.gas,null);
 const b=operationDayReserve({...data,parking:0,available:13000});assert.equal(b.park,0);assert.equal(b.remaining,-15000);
});
