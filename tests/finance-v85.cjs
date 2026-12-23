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
  const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']});
  try{
  const p=await b.newPage({viewport:{width:390,height:844},timezoneId:'America/Bogota',serviceWorkers:'block'});
  await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  p.setDefaultTimeout(5000);
  await p.clock.setFixedTime(new Date('2026-12-07T17:00:00-05:00'));
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin);
  const tap=sel=>p.locator(sel).click(),fill=(sel,val)=>p.locator(sel).fill(String(val));
  const goIncome=()=>tap('nav [data-t=reg]');
  const selectDate=async(date)=>{await fill('#f',date)};
  const amount=val=>fill('#i_Didi',val);
  const stored=date=>p.evaluate(d=>S.d.filter(r=>r.f===d).map(({ing,com,commissionMode,commissionValue})=>[ing,com,commissionMode??null,commissionValue??null]),date);
  await goIncome();await selectDate('2026-10-10');await amount(100000);await tap('#addD');
  assert.deepEqual(await stored('2026-10-10'),[[100000,15000,'pct',15]]);
  await p.evaluate(()=>{S.s.com.Didi=30});
  await amount(120000);await tap('#addD');
  assert.deepEqual(await stored('2026-10-10'),[[120000,18000,'pct',15]]);
  await p.evaluate(()=>{S.s.cm={Didi:'fix'};S.s.cf={Didi:17000}});
  await selectDate('2026-10-11');await amount(90000);await tap('#addD');
  await p.evaluate(()=>{S.s.cm.Didi='pct';S.s.com.Didi=42});
  await amount(120000);await tap('#addD');
  assert.deepEqual(await stored('2026-10-11'),[[120000,17000,'fix',17000]]);
  await p.evaluate(()=>{
    S.d.push({id:1401,f:'2026-10-12',app:'Didi',ing:100000,com:15000,km:0,h:0,day:1},{id:1402,f:'2026-10-13',app:'Didi',ing:100000,com:0,km:0,h:0,day:1},{id:1403,f:'2026-10-14',app:'Didi',ing:100000,com:null,km:0,h:0,day:1});
  });
  await selectDate('2026-10-12');await fill('#km',40);await tap('#addD');
  assert.deepEqual(await stored('2026-10-12'),[[100000,15000,null,null]]);
  await amount(120000);await tap('#addD');
  await p.locator('#journey-commission-0').waitFor();
  assert.equal(await p.locator('#journey-commission-0').evaluate(el=>document.activeElement===el),true);
  assert.deepEqual(await stored('2026-10-12'),[[100000,15000,null,null]]);
  await fill('#journey-commission-0',18000);
  assert.equal(await p.locator('#day-value').textContent(),'$120.000');
  await tap('#addD');
  assert.deepEqual(await stored('2026-10-12'),[[120000,18000,null,null]]);
  await selectDate('2026-10-13');await amount(140000);await tap('#addD');
  assert.deepEqual(await stored('2026-10-13'),[[140000,0,null,null]]);
  await selectDate('2026-10-14');await amount(150000);await tap('#addD');
  await p.locator('#journey-commission-0').waitFor();
  assert.deepEqual(await stored('2026-10-14'),[[100000,null,null,null]]);
  await fill('#journey-commission-0',0);await tap('#addD');
  assert.deepEqual(await stored('2026-10-14'),[[150000,0,null,null]]);
  await p.reload();assert.deepEqual(await stored('2026-10-10'),[[120000,18000,'pct',15]]);
  await tap('#settings-toggle');await p.locator('#smeta').evaluate(el=>el.closest('details').open=true);await fill('#smeta',2500);await tap('#save-goals');await p.keyboard.press('Escape');
  assert.deepEqual(await p.evaluate(()=>{const v=dailyGoalProjection('2026-12');return [v.targetMin,v.targetMax]}),[220000,220000]);
  await p.evaluate(()=>{
    S.openingBalances={'2026-12':75000};
    S.b.e.push({id:1404,f:'2026-12-21',c:'Mercado',v:40000,n:'Fecha futura QA'});
    renderIni();showTab('bud');$('bm').value='2026-12';renderBud();
  });
  assert.equal(await p.locator('#in').textContent(),'$75.000');
  const budget=await p.locator('#bbal').textContent();
  assert.match(budget,/Caja al día\$75\.000/);assert.match(budget,/Caja proyectada con movimientos ya fechados\$35\.000/);
  assert.match(budget,/Gastado\$0/);assert.match(await p.locator('#bhist').textContent(),/Fecha futura/);
  await p.evaluate(()=>{$('bm').value='2027-01';renderBud()});
  assert.match(await p.locator('#bbal').textContent(),/Saldo inicial proyectado\$35\.000/);
  assert.deepEqual(errors,[]);
  console.log('OK: rate history %, fixed, legacy unchanged, manual, zero, unknown; refresh; goal $220K–$220K, budget $75K actual vs $35K projected.');
  }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
