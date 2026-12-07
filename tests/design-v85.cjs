const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'), MIME={'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
 const file=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 if(!/^(js\/)?[a-z0-9_.-]+$/i.test(file))return res.writeHead(404).end();
 try { res.setHeader('content-type',MIME[path.extname(file)]||'application/json');res.end(fs.readFileSync(path.join(root,file))); }
 catch{return res.writeHead(404).end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']});
 try{
 for(const w of [320,390,430,768,1280]){
  const height=w===320?568:844;
  const p=await browser.newPage({viewport:{width:w,height},timezoneId:'America/Bogota',serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000);
  await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  await p.goto(origin);
  await p.evaluate(()=>{
   const today=iso(new Date()),month=today.slice(0,7);
   S.openingBalances={[month]:70000};
   S.d.push({id:11,f:today,app:'Uber',ing:110000,com:15000,km:0,h:0,day:1});
   S.k[today]={km:100,h:8};S.g.push({id:12,f:today,c:'Gasolina',v:30000,d:'Gasto de ejemplo'});
   S.b.e.push({id:13,f:today,c:'Mercado',v:9000,n:'Personal de ejemplo'});
   S.mo={...S.mo,marca:'Benelli',linea:'TNT 150i',placa:'QA 001',color:'Blanca',km:19000};
   S.doc.SOAT=today;
   S.m.push({id:14,c:'Aceite de motor',km:17140,f:today,v:0,int:2500,mes:0});
   storeActiveVehicle();all();
  });
  assert.equal(await p.getByRole('navigation').getByRole('button').count(),5);
  assert.equal(await p.locator('.mast [data-go=mot]').count(),0);
  assert.match(await p.locator('#caja-hero').textContent(),/Caja calculada.*\$126\.000/);
  assert.match(await p.locator('#caja-kpis').textContent(),/Neto operativo\$65\.000/);
  await p.locator('#ichips [data-p=semana]').click();
  assert.equal(await p.locator('#ichips [data-p=semana]').getAttribute('aria-pressed'),'true');
  assert.equal(await p.locator('#ichips [data-p=hoy]').getAttribute('aria-pressed'),'false');
  assert.match(await p.locator('#caja-hero strong').textContent(),/126\.000/);
  await p.getByText('Ver actividad y saldo del mes',{exact:true}).click();
  await p.getByText('Ver desglose',{exact:true}).click();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),w,'desglose moves document horizontally');
  if(process.env.MOTO_PREVIEW_DIR&&[390,1280].includes(w)){
    await p.evaluate(()=>{document.querySelector('.caja-ledger').open=false;scrollTo(0,0);});
    await p.screenshot({path:path.join(process.env.MOTO_PREVIEW_DIR,'inicio-'+w+'.png')});
  }
  await p.getByRole('navigation').getByRole('button',{name:'Mi moto'}).click();
  assert.equal(await p.locator('nav [data-t=mot]').getAttribute('aria-current'),'page');
  assert.equal(await p.locator('#ttl').textContent(),'Mi moto');
  assert.match(await p.locator('#garage-model').textContent(),/Benelli TNT 150i/);
  assert.match(await p.locator('#garage-deadlines').textContent(),/SOAT.*Vence hoy.*Aceite de motor.*640 km/);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),w);
  if(w===1280)assert.equal(await p.locator('#t-mot').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),2);
  if(process.env.MOTO_PREVIEW_DIR&&[390,1280].includes(w))await p.screenshot({path:path.join(process.env.MOTO_PREVIEW_DIR,'mi-moto-'+w+'.png')});
  await p.getByRole('button',{name:'Registrar mantenimiento',exact:true}).click();
  assert(await p.locator('#garage-maintenance').evaluate(el=>el.open&&el.querySelector('summary')===document.activeElement));
  await p.locator('#settings-toggle').click();
  await p.waitForFunction(()=>document.activeElement===document.querySelector('#t-set .profile-subview-close'));
  await p.keyboard.press('Escape'); assert.equal(await p.locator('#settings-toggle').getAttribute('aria-expanded'),'false');
  assert.equal(await p.locator('#settings-toggle').evaluate(el=>el===document.activeElement),true);
  await p.locator('.mast [data-go=bud]').click();
  await p.locator('#t-bud').getByRole('button',{name:'Volver',exact:true}).click();
  assert.equal(await p.locator('#t-mot.on').isVisible(),true);
  assert.deepEqual(errors,[]);
  console.log('PASS diseño',w);
  await p.close();
 }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
