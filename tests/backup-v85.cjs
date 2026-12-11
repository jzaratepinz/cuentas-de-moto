// Restore through the local app's actual paste/file controls. No network to any external host.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root = path.resolve(__dirname, '..');
const types = {'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.svg':'image/svg+xml'};
const server = http.createServer((req, res) => {
  const file = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html';
  if (!/^(js\/)?[\w.-]+$/.test(file)) return res.writeHead(404).end();
  try {res.setHeader('content-type', types[path.extname(file)] || 'application/json');res.end(fs.readFileSync(path.join(root,file)));}
  catch {res.writeHead(404).end();}
});
(async () => {
  await new Promise(r => server.listen(0,'127.0.0.1',r));
  const origin = 'http://127.0.0.1:'+server.address().port;
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},timezoneId:'America/Bogota',serviceWorkers:'block',acceptDownloads:true});
    await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
    let prompts = 0; const errors = [];
    page.on('dialog', async dialog => {assert.equal(dialog.type(),'confirm');prompts++;await dialog.accept();});
    page.on('pageerror',err=>errors.push(err.message));
    await page.goto(origin+'/');
    const day = await page.evaluate(()=>iso(new Date()));
    await page.evaluate(date=>{S.g.push({id:94277,f:date,c:'Gasolina',v:13700,d:'Gasto anterior de control'});if(!save())throw Error('No guardó la prueba');},day);
    const original = await page.evaluate(()=>JSON.stringify(S));
    await page.locator('#settings-toggle').click();
    await page.getByText('Respaldo y exportación',{exact:true}).click();
    const legacy = {
      s:{galon:'16500',kmgal:'110',mant:'130',fijos:0,dias:20,meta:1000,gmode:'calc',mmode:'calc',fmode:'real',com:{Uber:'15'}},
      v3:1,v5:1,v7:1, d:[{f:day,app:'Uber',ing:'100000',com:15000}],
      g:[{f:day,c:'Gasolina',v:'12000'}], k:{[day]:{km:'30'}},x:{[day]:{prop:'5000'}},
      b:{cat:{Mercado:'50000'},e:[]},wallets:[{name:'Efectivo',balance:'16000'}],
      vehicles:[{id:'moto-1',mo:{cc:150,km:'1300'},ohist:{},m:{}}],activeVehicleId:'moto-1',
      openingBalances:{[day.slice(0,7)]:-32000}
    };
    const reject = [
      [data=>{data.s.com.Uber=150}, /Comisiones/],
      [data=>{data.s.galon=-1}, /Ajustes.*galon/],
      [data=>{data.s.kmgal=0}, /rendimiento por galón/],
      [data=>{data.g[0].v=-3200}, /Gasto de moto.*v /],
      [data=>{data.b.e=[{f:day,c:'Mercado',v:-1000}]}, /Gasto personal/],
      [data=>{data.x[day].prop=-10}, /Jornada.*prop/],
      [data=>{data.k[day].h=25}, /Jornada.*h /],
      [data=>{data.wallets.push({name:' EFECTIVO ',balance:200})}, /duplicadas/],
      [data=>{data.vehicles[0].mo.km=-300}, /Ficha.*km/],
      [data=>{data.vehicles[0].iv={Aceite:{km:-300}}}, /Intervalos.*km/],
      [data=>{data.d[0].commissionMode='pct';data.d[0].commissionValue=135}, /commissionValue/]
    ];
    for (const [mutate, pattern] of reject) {
      const bad = structuredClone(legacy);mutate(bad);
      await page.locator('#imp').fill(JSON.stringify(bad));
      await page.locator('#impb').click();
      assert.match(await page.locator('#msg').textContent(), pattern);
      assert.equal(await page.evaluate(()=>JSON.stringify(S)),original);
    }
    assert.equal(prompts,0,'Invalid inputs got to destructive confirmation.');
    await page.locator('#imp').fill(JSON.stringify(legacy));
    await page.locator('#impb').click();
    await page.waitForFunction(()=>$('msg').textContent.includes('Respaldo restaurado'));
    assert.equal(prompts,1);
    const numbers = await page.evaluate(date=>{
      const c=calc([date,date,1]);
      return {k:S.k[date],x:S.x[date],ing:c.ing,net:c.neta,g:S.g[0],wallet:S.wallets[0],opening:S.openingBalances[date.slice(0,7)]};
    },day);
    assert.deepEqual(numbers.k,{km:30,h:0});
    assert.deepEqual(numbers.x,{bon:0,prop:5000,otr:0});
    assert.equal(numbers.ing,105000);
    assert.equal(numbers.net,81600);
    assert(numbers.g.id>0);
    assert.equal(numbers.wallet.balance,16000);
    assert.equal(numbers.opening,-32000);
    await page.evaluate(()=>{S.d[0].commissionMode='pct';S.d[0].commissionValue=15;save()});
    const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#backup-json-download').click()]);
    const file=await download.path();
    await page.locator('#backup-json-file').setInputFiles({name:'prueba-v85.json',mimeType:'application/json',buffer:fs.readFileSync(file)});
    await page.waitForFunction(()=>$('msg').textContent.includes('Respaldo restaurado'));
    assert.equal(prompts,2);
    assert.deepEqual(await page.evaluate(()=>[S.d[0].commissionMode,S.d[0].commissionValue,S.d[0].com]),['pct',15,15000]);
    assert.deepEqual(errors,[]);
    console.log('OK: 11 casos rechazados sin confirmar ni modificar datos, restauración antigua normalizada con cálculos finitos, y respaldo propio descargado/restaurado por archivo.');
  } finally {await browser.close();server.close();}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
