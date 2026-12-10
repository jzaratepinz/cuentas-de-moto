// Ordinary hosted login/recovery workflows with an isolated fake provider.
// The route block prevents every attempt to use a real external endpoint.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..');
const server=http.createServer((request,response)=>{
 const pathname=new URL(request.url,'http://localhost').pathname.replace(/^\/cuentas-de-moto\//,'');
 const asset=pathname||'index.html';
 if(!/^(?:js\/)?[\w.-]+$/.test(asset))return response.writeHead(404).end();
 try{response.setHeader('content-type',{'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'}[path.extname(asset)]||'application/json');response.end(fs.readFileSync(path.join(root,asset)))}catch{return response.writeHead(404).end()}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port+'/cuentas-de-moto/';
 const provider='https://obifekwncoeuhvcnbckk.supabase.co';
 const expires=Math.floor(Date.now()/1000)+3600;
 const user={id:'local-qa-account',email:'qa@example.test',user_metadata:{display_name:'Perfil local'}};
 const ordinary={access_token:'test-login',refresh_token:'test-login-refresh',expires_at:expires,user,provider_token:'test-provider',example_extra:'not needed'};
 const recovery={access_token:'test-recovery',refresh_token:'test-recovery-refresh',type:'recovery',expires_at:String(expires)};
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']});
 const issues=[],calls=[];
 const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});
 await ctx.route('**/*',async r=>{
  const req=r.request(),target=new URL(req.url());
  if(req.url().startsWith(base))return r.continue();
  if(target.origin!==provider)return r.abort();
  calls.push({path:target.pathname,search:target.search,method:req.method(),auth:req.headers().authorization||''});
  const response=(data,status=200)=>r.fulfill({status,json:data});
  if(target.pathname==='/auth/v1/token')return response(ordinary);
  if(target.pathname==='/auth/v1/user')return response(user);
  if(target.pathname==='/auth/v1/recover'||target.pathname==='/auth/v1/logout')return response({});
  if(target.pathname==='/rest/v1/cuentas')return response([]);
  return response({},404);
 });
 const page=await ctx.newPage();
 page.setDefaultTimeout(8000);
 page.on('pageerror',e=>issues.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&/Content Security Policy|Refused to execute/i.test(m.text()))issues.push(m.text())});
 try{
  await page.goto(base+'index.html?v=86');
  assert.equal(await page.locator('#hosted-app-policy').count(),1);
  assert.equal(await page.locator('meta[name=referrer]').getAttribute('content'),'no-referrer');
  await page.locator('#profile-trigger').click();
  await page.locator('#cloud-email').fill(user.email);
  await page.locator('#cloud-forgot').click();
  await page.waitForFunction(()=>document.querySelector('#cloud-auth-msg').textContent.includes('recibirás'));
  const reset=calls.find(x=>x.path==='/auth/v1/recover');
  assert.equal(new URLSearchParams(reset.search).get('redirect_to'),base);
  await page.locator('#cloud-password').fill('LocalPrueba123');
  await page.locator('#cloud-login').click();
  await page.waitForFunction(()=>document.querySelector('#cloud-user').textContent==='qa@example.test');
  await page.reload();
  await page.waitForFunction(()=>document.querySelector('#cloud-user').textContent==='qa@example.test');
  const persisted=await page.evaluate(()=>JSON.parse(localStorage.getItem('cuentasmoto1_auth')));
  assert.deepEqual(persisted,{access_token:ordinary.access_token,refresh_token:ordinary.refresh_token,expires_at:expires,user:{id:user.id}});
  assert(calls.some(x=>x.path==='/rest/v1/cuentas'&&x.auth==='Bearer test-login'));
  await page.evaluate(()=>sessionStorage.setItem('cuentasmoto1_recovery','old tab entry'));
  await page.goto(base+'index.html?v=86#'+new URLSearchParams(recovery));
  await page.locator('#cloud-recovery-dialog').waitFor({state:'visible'});
  assert.equal(new URL(page.url()).hash,'');
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('cuentasmoto1_recovery')),null);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('cuentasmoto1_auth')).access_token),'test-login');
  await page.locator('#cloud-new-password').fill('PruebaLocal456');
  await page.locator('#cloud-confirm-password').fill('PruebaLocal456');
  await page.locator('#cloud-save-password').click();
  await page.locator('#cloud-recovery-dialog').waitFor({state:'hidden'});
  assert(calls.some(x=>x.path==='/auth/v1/user'&&x.method==='PUT'&&x.auth==='Bearer test-recovery'));
  assert.deepEqual(issues,[]);
  console.log('OK: aplicación con CSP, inicio y restauración de sesión mínimos, destino canónico, recuperación local sin credenciales en URL/almacenamiento temporal, sincronización con proveedor simulado.');
 } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
