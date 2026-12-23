const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{const n=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(!/^(js\/)?[\w.-]+$/.test(n))return res.writeHead(404).end();try{res.setHeader('content-type',{'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png'}[path.extname(n)]||'application/json');res.end(fs.readFileSync(path.join(root,n)))}catch{return res.writeHead(404).end()}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']});
try{
for(const width of [320,390,1280]){
 const p=await b.newPage({viewport:{width,height:844},timezoneId:'America/Bogota',serviceWorkers:'block'});const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());await p.goto(origin);p.setDefaultTimeout(5000);
 const nav=p.locator('nav [data-t=mot], .mast [data-go=mot]'), click=s=>p.locator(s).click(),fill=(s,v)=>p.locator(s).fill(v);
 await click('#settings-toggle');await click('#settings-moto');
 const ficha=p.locator('#mp');if(!await ficha.isVisible())await p.getByRole('heading',{name:'Ficha de la moto'}).click();
 await fill('#mp','qa111');await fill('#mcc','-150');await click('#mfs');
 assert.match(await p.locator('#msg').textContent(),/cilindraje/);assert.equal(await p.evaluate(()=>S.mo.placa||''),'');
 await fill('#mcc','150');await fill('#mk','-1000');await click('#mfs');
 assert.match(await p.locator('#msg').textContent(),/kilometraje/);
 await fill('#mk','1.000');await fill('#mrate','-1.5');await click('#mfs');assert.match(await p.locator('#msg').textContent(),/tarifa/);
 await fill('#mrate','0');await fill('#mbrand','Moto inicial');await click('#mfs');
 assert.deepEqual(await p.evaluate(()=>[S.mo.placa,S.mo.cc,S.mo.km,S.mo.tarifa]),['QA111',150,1000,0]);
 assert.equal(await p.locator('#mrate').inputValue(),'0');
 const cars=p.locator('#vehicle-select');const first=await cars.inputValue();p.once('dialog',d=>d.accept());await click('#add-vehicle');
 const second=await cars.inputValue();assert.notEqual(first,second);
 await fill('#mp','QA222');await fill('#mbrand','Otra moto');await click('#mfs');
 const draft=p.locator('#vehicle-draft-dialog');
 await cars.selectOption(first);await fill('#mbrand','Mantener edición');await cars.selectOption(second);
 assert(await draft.isVisible());assert.equal(await cars.inputValue(),first);
 await draft.getByRole('button',{name:'Seguir editando'}).click();assert.equal(await p.locator('#mbrand').inputValue(),'Mantener edición');
 await cars.selectOption(second);await p.keyboard.press('Escape');assert.equal(await cars.inputValue(),first);
 await cars.selectOption(second);await draft.getByRole('button',{name:'Descartar cambios'}).click();assert.equal(await p.locator('#mbrand').inputValue(),'Otra moto');
 await cars.selectOption(first);assert.equal(await p.locator('#mbrand').inputValue(),'Moto inicial');
 await fill('#mbrand','Guardada original');await cars.selectOption(second);
 await draft.getByRole('button',{name:'Guardar ficha y continuar'}).click();assert.equal(await p.locator('#mbrand').inputValue(),'Otra moto');
 await cars.selectOption(first);assert.equal(await p.locator('#mbrand').inputValue(),'Guardada original');
 await fill('#mk','-9');await cars.selectOption(second);await draft.getByRole('button',{name:'Guardar ficha y continuar'}).click();
 assert.equal(await cars.inputValue(),first);assert.equal(await p.locator('#mk').inputValue(),'-9');assert.match(await p.locator('#msg').textContent(),/kilometraje/);
 assert.deepEqual(errors,[]);await p.close();console.log(width,'OK validación, cancelar/descartar/guardar borrador y aislamiento por moto');
}
}finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
