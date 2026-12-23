const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/cua_node/lib/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json','.svg':'image/svg+xml'};
const key="B"+"A".repeat(86), release=fs.readFileSync(path.join(root,"index.html"),"utf8").match(/data-release="(\d+)"/)[1];
const server=http.createServer((req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 if(!/^(js\/)?[a-zA-Z0-9_.-]+$/.test(p))return res.writeHead(404).end();
 try{
  let body=fs.readFileSync(path.join(root,p));
  if(p==="supabase-config.js"){
    // If the app requests the unversioned path it receives the old cached config.
    const version=new URL(req.url,"http://localhost").searchParams.get("v");
    body=body.toString().replace(/paymentPushPublicKey:\s*"[^"]*"/,"paymentPushPublicKey: "+JSON.stringify(version===release?key:""));
  }
  if(p==="sw.js")body=`
  self.testHandlers={};
  const bindHandlers=self.addEventListener.bind(self);
  self.addEventListener=(kind,cb)=>{self.testHandlers[kind]=cb;bindHandlers(kind,cb)};
  `+body.toString();
  res.setHeader('content-type',types[path.extname(p)]||'text/plain');res.end(body);
 }catch{return res.writeHead(404).end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']});
 try{
  for(const width of [320,390,1280]){
   const ctx=await browser.newContext({viewport:{width,height:844},permissions:['notifications']});
   // No real network other than the app and no real device/account data.
   await ctx.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
   await ctx.addInitScript(()=>{
    window.mock={permission:"granted",installed:true,cloudRow:null,events:[],sub:null};
    Object.defineProperty(navigator,"standalone",{get:()=>mock.installed,configurable:true});
    Object.defineProperty(navigator,"userAgent",{value:"QA iPhone"});
    Object.defineProperty(Notification,"permission",{get:()=>mock.permission,configurable:true});
    const json={endpoint:"https://web.push.apple.com/fake-device",keys:{p256dh:"B"+"A".repeat(86),auth:"A".repeat(22)}};
    PushManager.prototype.getSubscription=async()=>mock.sub;
    PushManager.prototype.subscribe=async options=>{
     if(options.applicationServerKey.length!==65||!options.userVisibleOnly)throw Error("Bad subscribe");
     mock.events.push("subscribe");
     return mock.sub={endpoint:json.endpoint,toJSON:()=>json,unsubscribe:async()=>{mock.sub=null;return true;}};
    };
   });
   const page=await ctx.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base);await page.evaluate(()=>navigator.serviceWorker.ready);
   await page.locator('#settings-toggle').click();
   await page.locator('#payment-push-details summary').click();
   await page.waitForFunction(()=>$("payment-push-state").textContent.includes("Inicia sesión"));
   assert.equal(await page.locator('#payment-push-enable').isVisible(),false);
   await page.evaluate(()=>{
    cloudFetch=async(path,options={})=>{
     if(!path.startsWith("/rest/v1/moto_payment_push"))return new Response(null,{status:404});
     if(options.method==="POST"){mock.cloudRow=JSON.parse(options.body);mock.events.push("save");return new Response(null,{status:204});}
     if(options.method==="DELETE"){mock.cloudRow=null;mock.events.push("disable");return new Response(null,{status:204});}
     if(mock.unavailable)return new Response(null,{status:503});
     return Response.json(mock.cloudRow?[mock.cloudRow]:[]);
    };
    cloudUser={id:"synthetic"};
    mock.unavailable=true;
    mock.installed=false;
    dispatchEvent(new Event("cuentasmoto:scopechange"));
   });
   await page.waitForFunction(()=>$("payment-push-state").textContent.includes("pantalla de inicio"));
   await page.evaluate(()=>{mock.installed=true;dispatchEvent(new Event("online"));});
   await page.locator("#payment-push-retry").waitFor();
   assert(await page.locator("#payment-push-oil").isDisabled());
   await page.evaluate(()=>{mock.unavailable=false;});
   await page.locator("#payment-push-retry").click();
   await page.waitForFunction(()=>$("payment-push-state").textContent.includes("Desactivados"),null,{timeout:4300}).catch(async e=>{console.error(await page.evaluate(()=>({mock,permission:Notification.permission,text:$("payment-push-state").textContent,owner:cloudUser?.id})));throw e;});
   assert(!(await page.locator('#payment-push-amount').isChecked()));
   await page.locator('#payment-push-enable').click();
   await page.waitForFunction(()=>$("payment-push-state").textContent.includes("Avisos activos en este dispositivo"),null,{timeout:3500}).catch(async e=>{console.error(await page.evaluate(()=>({mock,permission:Notification.permission,text:$("payment-push-state").textContent})));throw e;});
   assert.deepEqual(await page.evaluate(()=>mock.events),["subscribe","save"]);
   assert.equal(await page.evaluate(()=>mock.cloudRow.show_amount),false);
   await page.locator('#payment-push-amount').check();
   await page.locator('#payment-push-enable').click();
   await page.waitForFunction(()=>mock.cloudRow.show_amount&&$("payment-push-enable").disabled===false);
   assert.deepEqual(await page.evaluate(()=>mock.events),["subscribe","save","save"]);
   assert.equal(await page.locator('#payment-push-oil').isChecked(),false);
   await page.locator('#payment-push-oil').check();
   await page.locator('#payment-push-enable').click();
   await page.waitForFunction(()=>mock.cloudRow.oil_enabled&&$("payment-push-enable").disabled===false);
   const overflow=await page.locator("#payment-push-card").evaluate(x=>x.scrollWidth>x.clientWidth+1);
   assert.equal(overflow,false,'overflow '+width);
   const sw=ctx.serviceWorkers()[0];
   const notification=await sw.evaluate(async()=>{
    let result,done;
    self.registration.showNotification=async(title,options)=>{result={title,options};};
    self.testHandlers.push({data:{json:()=>({kind:"payments",body:"Un pago pendiente."})},waitUntil:p=>done=p});
    await done;return result;
   });
   assert.equal(notification.title,"Cuentas de Moto");
   assert.equal(notification.options.body,"Un pago pendiente.");
   const click=await sw.evaluate(async()=>{
    let opened=null,focused=0,closed=0,done;
    self.clients.matchAll=async()=>[];
    self.clients.openWindow=async url=>{opened=url;};
    const event={notification:{data:{kind:"payments"},close:()=>closed++},waitUntil:p=>done=p};
    self.testHandlers.notificationclick(event);await done;
    const fromClosed=opened;opened=null;
    self.clients.matchAll=async()=>[{url:self.location.origin+"/",focus:async()=>focused++}];
    self.testHandlers.notificationclick(event);await done;
    return {fromClosed,opened,focused,closed};
   });
   assert.equal(new URL(click.fromClosed).searchParams.get("avisos"),"pagos");
   assert.deepEqual([click.opened,click.focused,click.closed],[null,1,2]);
   const oilAlert=await sw.evaluate(async()=>{
    let notice,opened,done;
    self.registration.showNotification=async(_,options)=>{notice=options;};
    self.clients.matchAll=async()=>[];
    self.clients.openWindow=async url=>{opened=url;};
    self.testHandlers.push({data:{json:()=>({kind:"oil",body:"Ya toca el cambio de aceite."})},waitUntil:p=>done=p});
    await done;
    self.testHandlers.notificationclick({notification:{data:notice.data,close:()=>{}},waitUntil:p=>done=p});
    await done;return {notice,opened};
   });
   assert.equal(oilAlert.notice.tag,"cuentas-moto-aceite");
   assert.equal(new URL(oilAlert.opened).searchParams.get("avisos"),"aceite");
   await page.locator('#payment-push-disable').click();
   await page.waitForFunction(()=>$("payment-push-state").textContent.includes("Desactivados"),null,{timeout:4300}).catch(async e=>{console.error(await page.evaluate(()=>({mock,permission:Notification.permission,text:$("payment-push-state").textContent,owner:cloudUser?.id})));throw e;});
   assert.equal(await page.evaluate(()=>mock.cloudRow||mock.sub),null);
   if(width===390){
     const exported=await page.evaluate(async()=>{
       const original=URL.createObjectURL, click=HTMLAnchorElement.prototype.click;
       let blob;URL.createObjectURL=value=>{blob=value;return original.call(URL,value);};
       HTMLAnchorElement.prototype.click=function(){};
       try { await downloadPortable(false);return blob?await blob.text():$("msg").textContent; }
       finally { URL.createObjectURL=original; HTMLAnchorElement.prototype.click=click; }
     });
     assert.match(exported,/<html[^>]*data-portable/);
     assert(!exported.includes("web.push.apple.com/fake-device"));
     await ctx.setOffline(true);
     await page.reload();
     assert.equal(await page.locator("html").getAttribute("data-release"),release);
     await page.locator('#caja-kpis article').first().waitFor();
   }
   assert.deepEqual(errors,[]);
   await ctx.close();
  }
  console.log("Chromium 320 / 390 / 1280: sign-in gate, standalone gate, enrollment, default privacy, preference, push handler, disable.");
 }finally{await browser.close();server.close();}
})().catch(e=>{server.close();console.error(e);process.exitCode=1;});
