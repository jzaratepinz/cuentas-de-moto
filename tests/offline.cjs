const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'), current=Number(fs.readFileSync(path.join(root,"index.html"),"utf8").match(/data-release="(\d+)"/)[1]);
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json','.svg':'image/svg+xml'};
const old=process.env.MOTO_PREVIOUS_DIR;
const previousRelease=old?Number(fs.readFileSync(path.join(old,"index.html"),"utf8").match(/data-release="(\d+)"/)[1]):current;
let source=old||root;
const server=http.createServer((req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 if(!/^(js\/)?[a-zA-Z0-9_.-]+$/.test(p))return res.writeHead(404).end();
 try{res.setHeader('content-type',types[path.extname(p)]||'text/plain');res.end(fs.readFileSync(path.join(source,p)))}catch{return res.writeHead(404).end()}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']});
 try{
  const c=await browser.newContext({viewport:{width:390,height:844}});
  await c.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const p=await c.newPage();await p.goto(base);await p.locator('#caja-kpis article').first().waitFor();
  await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
  const previous=await p.evaluate(async()=>{
   const day=iso(new Date());S.g.push({id:8080,f:day,c:'Gasolina',v:13750,d:'REGISTRO DE PRUEBA OFFLINE'});save();
   return parseCache(cacheKey).data.g[0].v;
  });
  assert.equal(previous,13750);
  if(old){
   source=root;
   await p.evaluate(async()=>{const r=await navigator.serviceWorker.ready;await r.update();});
   // Cache creation is not the same as activation/controller replacement. Poll
   // from Node to obtain a fresh page observation instead of an animation-frame
   // predicate racing the worker. Verify both the controlling worker's release
   // and its activated state, the presence of precached assets and cleanup.
   const deadline=Date.now()+30000;
   let snapshot=null;
   while(Date.now()<deadline){
    snapshot=await p.evaluate(async n=>{
     const controller=navigator.serviceWorker.controller;
     const cacheName='cuentas-moto-iphone-v'+n;
     const keys=await caches.keys();
     const bucket=keys.includes(cacheName)?await caches.open(cacheName):null;
     const assets=!!bucket&&!!(await bucket.match(new URL('js/finance.js?v='+n,location.href).href))&&!!(await bucket.match(new URL('index.html',location.href).href));
     const release=controller?await new Promise(resolve=>{
      const finish=value=>{clearTimeout(timer);navigator.serviceWorker.removeEventListener('message',receive);resolve(value)};
      const receive=e=>{if(e.source===controller&&e.data?.type==='APP_RELEASE')finish(e.data.release)};
      const timer=setTimeout(()=>finish(null),1000);
      navigator.serviceWorker.addEventListener('message',receive);
      controller.postMessage({type:'CHECK_RELEASE'});
     }):null;
     return {keys,assets,release,state:controller?.state??null};
    },current);
    if(snapshot.keys.length===1&&snapshot.keys[0]==='cuentas-moto-iphone-v'+current&&snapshot.assets&&snapshot.release===current&&snapshot.state==='activated')break;
    await new Promise(r=>setTimeout(r,150));
   }
   assert(snapshot?.keys.length===1&&snapshot.keys[0]==='cuentas-moto-iphone-v'+current&&snapshot.assets&&snapshot.release===current&&snapshot.state==='activated',JSON.stringify(snapshot));
   // The upgrade must not replace the user's current form or data by itself.
   assert.equal(Number(await p.locator('html').getAttribute('data-release')),previousRelease);
   assert.equal(await p.evaluate(()=>S.g[0].v),13750);
   // Click the actual update action when the installed release is ready.
   await p.locator('#update-now').click();
   await p.waitForLoadState('load');
   await p.locator('#caja-kpis article').first().waitFor();
   assert.equal(Number(await p.locator('html').getAttribute('data-release')),current);
  }
  const catalogue=await p.evaluate(async n=>{
   const bucket=await caches.open('cuentas-moto-iphone-v'+n);
   const resources=[...document.querySelectorAll('script[src],link[rel=stylesheet]')].map(el=>el.src||el.href);
   return Promise.all(resources.map(async url=>[url,!!(await bucket.match(url))]));
  },current);
  assert(catalogue.some(([url,found])=>found&&new URL(url).pathname.endsWith('/js/finance.js')));
  assert(catalogue.every(([url,found])=>found),JSON.stringify(catalogue));
  await c.setOffline(true);await p.reload({waitUntil:'load'});
  assert.equal(await p.locator('#caja-kpis article').count(),4);
  assert.equal(await p.evaluate(()=>S.g[0].v),13750);
  assert.equal(await p.evaluate(()=>S.g[0].d),'REGISTRO DE PRUEBA OFFLINE');
  assert.equal(await p.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(16, 17, 20)');
  await c.setOffline(false);await p.reload({waitUntil:'load'});
  assert.equal(await p.evaluate(()=>S.g[0].v),13750);
  console.log(old?'versión anterior → v'+current:'v'+current+' limpia',': abre offline, conserva registros, vuelve online y mantiene estilos.');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
