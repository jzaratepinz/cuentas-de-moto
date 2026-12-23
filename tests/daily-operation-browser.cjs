const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
  const n=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
  if(!/^(js\/)?[\w.-]+$/.test(n))return res.writeHead(404).end();
  try{res.setHeader('content-type',{'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png'}[path.extname(n)]||'application/json');res.end(fs.readFileSync(path.join(root,n)))}catch{return res.writeHead(404).end()}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 for(const width of [320,390,1280]){
 const p=await b.newPage({viewport:{width,height:844},timezoneId:'America/Bogota',serviceWorkers:'block'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 await p.clock.setFixedTime(new Date('2026-12-15T17:00:00-05:00'));
 await p.goto(origin);
 await p.getByRole('button',{name:'Mi operación diaria'}).click();
 assert.match(await p.locator('#operation-estimate').textContent(),/Registra una jornada/);
 await p.evaluate(()=>{
  S.s.galon=16500;S.s.kmgal=110;S.s.mant=130;S.s.gmode='calc';S.s.mmode='calc';
  S.d.push({id:1,f:'2026-12-15',app:'Didi',ing:100000,com:10000,km:0,h:0,day:1});
  S.k['2026-12-15']={km:50,h:5,shifts:[{start:'05:00',end:'08:00'},{start:'13:00',end:'15:00'}]};
  S.g.push({f:'2026-12-15',c:'Gasolina',v:12000},{f:'2026-12-15',c:'Parqueadero',v:5000},{f:'2026-12-15',c:'Mantenimiento',v:20000},{f:'2026-12-15',c:'Peajes',v:3000},{f:'2026-12-14',c:'Gasolina',v:8000});
  S.b.e.push({f:'2026-12-15',c:'Mercado',v:10000});
  renderRes();
 });
 assert.match(await p.locator('#operation-summary').textContent(),/50 km.*5 h.*\$12\.000.*\$5\.000.*\$20\.000.*\$3\.000.*\$50\.000/);
 assert.match(await p.locator('#operation-estimate').textContent(),/\$208\.000.*104 km.*10,4 h/);
 await p.locator('#operation-ledger summary').first().click();
 assert.match(await p.locator('#operation-ledger dl').first().textContent(),/Gasolina\$12\.000Parqueadero\$5\.000Mantenimiento\$20\.000/);
 await p.locator('#operation-goal').fill('100000');
 assert.match(await p.locator('#operation-estimate').textContent(),/\$144\.000.*72 km/);
 await p.locator('#chips [data-p=cal]').click();
 assert.match(await p.locator('#operation-summary').textContent(),/\$20\.000.*\$42\.000/);
 assert.match(await p.locator('#operation-ledger').textContent(),/Sin jornada registrada/);
 // Today's reserve remains anchored to Bogotá's today even when the report filter changes.
 await p.evaluate(()=>{
  S.d[0].ing=150000;S.k['2026-12-15'].km=100;
  S.g=S.g.filter(x=>x.f!=='2026-12-15'||x.c==='Parqueadero');
  renderRes();
 });
 const today=p.locator('#operation-today');
 assert.match(await today.textContent(),/Después de gastos pagados\$135\.000/);
 assert.match(await today.textContent(),/Apartar para gasolina\$15\.000.*Apartar para mantenimiento\$13\.000/);
 assert.match(await today.textContent(),/Te quedarían después de apartar\$107\.000/);
 await p.locator('#operation-parking').fill('7000');
 assert.match(await today.textContent(),/Apartar para parqueadero\$2\.000/);
 assert.match(await today.textContent(),/Te quedarían después de apartar\$105\.000/);
 // No expenses recorded for parking/other is not the same as an explicit zero.
 const estimate=p.locator('#operation-estimate');
 await p.evaluate(()=>{S.g=S.g.filter(x=>x.c!=='Parqueadero');renderRes();});
 await p.locator('#operation-parking').fill('');
 assert.match(await estimate.textContent(),/Indica un valor válido de parqueadero/);
 assert.equal(await estimate.locator('dl').count(),0);
 assert.match(await p.locator('#operation-parking').getAttribute('placeholder'),/Sin dato/);
 assert.match(await today.textContent(),/Saldo tras lo calculado \(parcial\)/);
 await p.locator('#operation-parking').fill('0');
 assert.match(await estimate.textContent(),/Indica un valor válido de otros costos/);
 assert.match(await p.locator('#operation-other').getAttribute('placeholder'),/Sin dato/);
 await p.locator('#operation-other').fill('0');
 assert.match(await estimate.textContent(),/Incluye \$0 de parqueadero y \$0 de otros costos/);
 const snapshot=await p.evaluate(()=>JSON.stringify(S));
 await p.locator('#operation-parking').fill('xyz');
 assert.match(await estimate.textContent(),/Indica un valor válido de parqueadero/);
 await p.locator('#operation-parking').fill('0');
 assert.equal(await p.evaluate(()=>JSON.stringify(S)),snapshot,'simulation never writes user records');
 await p.evaluate(()=>{S.s.mant=0;renderRes();});
 assert.match(await estimate.textContent(),/Configura una reserva de desgaste mayor a cero/);
 assert.equal(await estimate.locator('dl').count(),0);
 assert.match(await today.textContent(),/Saldo tras lo calculado \(parcial\)/);
 await p.evaluate(()=>{delete S.s.mant;renderRes();});
 assert.match(await estimate.textContent(),/Configura una reserva de desgaste mayor a cero/);
 await p.evaluate(()=>{S.s.mant=130;renderRes();});
 assert.match(await estimate.textContent(),/Por producir en bruto/);
 await p.evaluate(()=>{delete S.k['2026-12-15'];renderRes();});
 assert.match(await today.textContent(),/Saldo tras lo calculado \(parcial\)/);
 assert.match(await today.textContent(),/Registra los kilómetros de hoy/);

 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.deepEqual(errors,[]);
 await p.close();console.log('Operación diaria OK: '+width);
 }
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
