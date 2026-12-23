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
 const resetUser={id:'local-reset-account',email:'reset@example.test'};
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
  if(target.pathname==='/auth/v1/user')return response(req.headers().authorization==='Bearer test-recovery'?resetUser:user);
  if(target.pathname==='/auth/v1/recover'||target.pathname==='/auth/v1/logout')return response({});
  if(target.pathname==='/rest/v1/cuentas')return response([]);
  return response({},404);
 });
 const page=await ctx.newPage();
 page.setDefaultTimeout(8000);
 page.on('pageerror',e=>issues.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&/Content Security Policy|Refused to execute/i.test(m.text()))issues.push(m.text())});
 try{
  await page.goto(base+'index.html?v=88');
  assert.equal(await page.locator('#hosted-app-policy').count(),1);
  assert.equal(await page.locator('meta[name=referrer]').getAttribute('content'),'no-referrer');
  await page.locator('#settings-toggle').click(); await page.locator('#profile-trigger').click();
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
  const recoverHash=new URLSearchParams(recovery).toString();
  // Completing a reset for B in a tab signed into A must not switch accounts.
  await page.evaluate(hash=>{location.hash=hash},recoverHash);
  await page.locator('#cloud-recovery-dialog').waitFor({state:'visible'});
  assert.equal(new URL(page.url()).hash,'');
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('cuentasmoto1_recovery')),null);
  assert.equal(await page.locator('#cloud-recovery-account').textContent(),'Cuenta a recuperar: '+resetUser.email);
  await page.locator('#cloud-new-password').fill('PruebaLocal456');
  await page.locator('#cloud-recovery-later').click();
  await page.locator('#cloud-recovery-open').click();
  await page.waitForFunction(()=>document.querySelector('#cloud-new-password').value==='');
  await page.locator('#cloud-new-password').fill('PruebaLocal456');
  await page.locator('#cloud-confirm-password').fill('PruebaLocal456');
  await page.locator('#cloud-save-password').click();
  await page.locator('#cloud-recovery-dialog').waitFor({state:'hidden'});
  assert(calls.some(x=>x.path==='/auth/v1/user'&&x.method==='PUT'&&x.auth==='Bearer test-recovery'));
  assert.equal(await page.locator('#cloud-user').textContent(),user.email);
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('cuentasmoto1_auth'))),persisted);
  assert(calls.every(x=>!(x.path==='/rest/v1/cuentas'&&x.auth==='Bearer test-recovery')));
  // Without a normal session, completing recovery leaves the app signed out.
  if(await page.locator('#settings-toggle').getAttribute('aria-expanded')!=='true')await page.locator('#settings-toggle').click();if(!(await page.locator('#cloud-logout').isVisible()))await page.locator('#profile-trigger').click(); await page.locator('#cloud-logout').click();
  await page.goto(base+'index.html?v=88#'+recoverHash);
  await page.locator('#cloud-recovery-dialog').waitFor({state:'visible'});
  await page.locator('#cloud-new-password').fill('PruebaLocal789');
  await page.locator('#cloud-confirm-password').fill('PruebaLocal789');
  await page.locator('#cloud-save-password').click();
  await page.locator('#cloud-recovery-dialog').waitFor({state:'hidden'});
  await page.getByText('Contraseña actualizada. Inicia sesión con tu nueva contraseña.').waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('cuentasmoto1_auth')),null);
  assert.equal(await page.locator('#cloud-user').textContent(),'');
  assert(calls.every(x=>!(x.path==='/rest/v1/cuentas'&&x.auth==='Bearer test-recovery')));
  await page.reload();
  assert.equal(await page.locator('#cloud-user').textContent(),'');
  assert.deepEqual(issues,[]);
  console.log('OK: aplicación con CSP, inicio y restauración de sesión mínimos, destino canónico, recuperación separada sin cambio de cuenta ni sesión persistente, sincronización con proveedor simulado.');
 } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
