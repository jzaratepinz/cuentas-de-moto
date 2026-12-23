const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
 const n=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 if(!/^(js\/)?[\w.-]+$/.test(n))return res.writeHead(404).end();
 let file;try{file=fs.readFileSync(path.join(root,n))}catch{return res.writeHead(404).end()}
 res.setHeader('content-type',{'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'}[path.extname(n)]||'application/json');res.end(file);
});
(async()=>{
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox']});
try{
 for(const width of [320,390,1280]){
 const p=await browser.newPage({viewport:{width,height:844},acceptDownloads:true,serviceWorkers:'block'});
 p.setDefaultTimeout(7000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 await p.goto(origin);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page overflow');
 await p.locator('nav [data-t=reg]').click();
 await p.locator('#approws input').first().fill('100000');
 await p.locator('#km').fill('-8');await p.locator('#h').fill('8');await p.locator('#addD').click();
 assert.match(await p.locator('#msg').textContent(),/Revisa/);
 await p.locator('#km').fill('80');
 const saved=await p.evaluate(()=>{const a=APPS[0];S.s.com[a]=15;return a});
 await p.locator('#addD').click();
 assert.match(await p.locator('#addD').textContent(),/Actualizar jornada/i);
 assert.equal(await p.evaluate(()=>S.d[0].com),15000);
 await p.evaluate(app=>{S.s.com[app]=30;},saved);
 assert.equal(await p.evaluate(()=>calc([S.d[0].f,S.d[0].f,1]).com),15000);
 await p.locator('#journey-history-tab').click();
 assert.match(await p.locator('#histI').textContent(),/100\.000/);
 await p.locator('nav [data-t=gas]').click();
 await p.locator('#gc').selectOption({index:1});
 await p.locator('#gv').fill('25000');await p.locator('#expense-note').fill('NOTA-CONTROL-4511');
 await p.locator('#expense-receipt').setInputFiles({name:'falso.png',mimeType:'image/png',buffer:fs.readFileSync(path.join(root,'icon-192.png'))});
 const double=await p.evaluate(async()=>{
  const original=compressReceipt;
  compressReceipt=async file=>{await new Promise(r=>setTimeout(r,35));return await original(file)};
  const button=$("addG");
  await Promise.all([button.onclick(),button.onclick()]);
  return S.g.length;
 });
 assert.equal(double,1,'double event produced more than one expense');
 assert.match(await p.locator('#hist').textContent(),/NOTA-CONTROL-4511/);
 if(width===390){
   // The production handlers are exercised with a disposable profile and network blocked.
   const byIcon=p.locator('#t-mot summary[data-icon=wrench]').first();
   await p.locator('#settings-toggle').click();await p.locator('#settings-moto').click();
   assert(await byIcon.isVisible());
   assert.match(await byIcon.evaluate(node=>getComputedStyle(node,'::before').webkitMaskImage),/data:image/);
   if(process.env.MOTO_PREVIEW_DIR)await p.screenshot({path:path.join(process.env.MOTO_PREVIEW_DIR,'01-Mi-moto.png'),style:'#msg {visibility:hidden}'});
   await byIcon.click();
   await p.locator('#mkm').fill('-25');await p.locator('#mv').fill('35000');await p.locator('#addM').click();
   assert.match(await p.locator('#msg').textContent(),/kilometraje entero/);
   await p.locator('#mkm').fill('2500');await p.locator('#mint').fill('23,5');await p.locator('#addM').click();
   assert.match(await p.locator('#msg').textContent(),/intervalo entero/);
   await p.locator('#mint').fill('2500');
   await p.evaluate(()=>{window.__originalSave=save;save=()=>false;});
   await p.locator('#addM').click();
   assert.match(await p.locator('#msg').textContent(),/No se guardó/);
   assert.equal(await p.locator('#mkm').inputValue(),'2500');
   assert.equal(await p.evaluate(()=>S.m.length),0);
   await p.evaluate(()=>{save=window.__originalSave;});
   if(process.env.MOTO_PREVIEW_DIR){await byIcon.evaluate(el=>window.scrollTo(0,window.scrollY+el.getBoundingClientRect().top-16));await p.screenshot({path:path.join(process.env.MOTO_PREVIEW_DIR,'02-Mantenimiento.png'),style:'#msg {visibility:hidden}'});}
   await p.locator('#addM').click();
   assert.equal(await p.evaluate(()=>S.m.length),1);
   assert.equal(await p.evaluate(()=>S.g.filter(x=>x.m&&x.id===S.m[0].id).length),1);
   await p.locator('nav [data-t=gas]').click();
   await p.locator('#expense-search').evaluate(el=>{for(let a=el.parentElement;a;a=a.parentElement)if(a.tagName==='DETAILS')a.open=true;});
   await p.locator('#expense-search').fill('25.000');
   assert.match(await p.locator('#hist').textContent(),/NOTA-CONTROL-4511/);
   await p.locator('#hist [data-a=r]').click();
   assert(await p.locator('#receipt-viewer').isVisible());
   assert(await p.locator('#receipt-preview').evaluate(img=>img.complete&&img.naturalWidth>0));
   await p.locator('#receipt-viewer button').click();
   assert(!(await p.locator('#receipt-viewer').isVisible()));
   await p.locator('#expense-search').fill('');
   await p.locator('nav [data-t=reg]').click();
   await p.locator('#journey-register-tab').click();
   await p.locator('#journey-register-tab').press('ArrowRight');
   assert.equal(await p.locator('#journey-history-tab').getAttribute('aria-selected'),'true');
   await p.locator('#journey-history-tab').press('Home');
   await p.locator('.shift-calculator summary').click();
   const shifts=await p.evaluate(()=>{
    $('shift-use').checked=true; $('shift-use').dispatchEvent(new Event('change')); let rows=[$('shift-one'),$('shift-two')], row=rows[0];
    row.querySelector('.shift-start').value='22:00';row.querySelector('.shift-end').value='';
    $('addD').click();
    const incomplete=$('msg').textContent;
    row.querySelector('.shift-end').value='02:00';
    $('add-shift').click();
    rows[1].querySelector('.shift-start').value='23:00';rows[1].querySelector('.shift-end').value='06:00';
    $('addD').click();const wrongDay=$('msg').textContent; $('shift-next-day').value='next'; rows[1].querySelector('.shift-start').value='01:00'; $('addD').click();const overlap=$('msg').textContent;
    $('shift-next-day').value='next'; rows[1].querySelector('.shift-start').value='04:00';
    $('addD').click();
    return {incomplete,wrongDay,overlap,h:S.k[$('f').value].h};
   });
   assert.match(shifts.incomplete,/Completa inicio y fin/);
   assert.match(shifts.wrongDay,/elige Día siguiente/); assert.match(shifts.overlap,/turnos que se cruzan/);assert.equal(shifts.h,6);
   const priority=await p.evaluate(()=>{
    const today=iso(new Date()), month=today.slice(0,7), old=addCivilMonths(month+'-01',-1).slice(0,7);
    const name='Control atrasado';S.b.cat[name]=500000;S.b.payDays[name]=1;S.b.payStarts[name]=old;
    const control={disabled:false,checked:true,dataset:{paymentName:name,paymentMonth:old}};
    updatePaymentStatus({target:{closest:()=>control}});
    updatePaymentStatus({target:{closest:()=>control}});
    const marker=markedPayment(name,old), expense=S.b.e.find(x=>x.id===marker.expenseId);
    const after=[paymentState(name,old,today).paid,paymentState(name,month,today).paid,expense.f===today,expense.paymentMonth,S.b.e.filter(x=>x.c===name).length];
    delete expense.paymentMonth;const legacy=!paymentState(name,month,today).paid&&paymentState(name,old,today).paid;
    const cash=calc([today,today,1]).personal;
    $('gft').value='personal';$('gfm').value=month;renderHist();
    const del=$('hist').querySelector('[data-a=d][data-id="'+expense.id+'"]');del.click();del.click();
    const deleted=[paymentState(name,old,today).paid,calc([today,today,1]).personal];
    const before=structuredClone(S);
    S.b.cat={Arriendo:500000};S.b.goal={app:'Uber'};S.s.dias=20;S.s.galon=15000;S.s.kmgal=100;S.s.mant=100;S.s.cm={Uber:'fix'};S.s.cf={Uber:20000};
    const fixed=dailyGoalProjection(month,{ing:0,apps:{},com:0});
    S.s.cf.Uber=50000;
    const breakeven=dailyGoalProjection(month,{ing:0,apps:{},com:0});
    const pack=validateMotoBackup(JSON.stringify({...S,openingBalances:{[month]:'1000'}}));
    const draftDate=iso(new Date(Date.now()+20*864e5));
    S.doc.SOAT=draftDate;storeActiveVehicle();
    $('obv').value=draftDate;$('obb').value='$777';
    $('ob-remind').value='7';$('ob-remind').onchange();
    const hidden=!$('ialert').textContent.includes('SOAT')&&$('obb').value==='$777';
    $('ob-remind').value='30';$('ob-remind').onchange();
    const shown=$('ialert').textContent.includes('SOAT');
    S=before;save();all();
    return {old,after,legacy,cash,deleted,commission:[fixed.commissionMin,fixed.commissionMax,fixed.netMin,fixed.netMax],breakeven:breakeven.requiredKm,balance:pack.openingBalances[month],hidden,shown};
   });
   assert.deepEqual(priority.after,[true,false,true,priority.old,1]);
   assert.equal(priority.legacy,true);
   assert.equal(priority.cash,500000);
   assert.deepEqual(priority.deleted,[false,0]);
   assert.deepEqual(priority.commission,[20000,20000,21000,113000]);
   assert.equal(priority.breakeven,100);
   assert.equal(priority.balance,1000);
   assert(priority.hidden&&priority.shown);
   const v84=await p.evaluate(()=>{
     const backup=structuredClone(S), realSave=save;
     const d=iso(new Date()), m=d.slice(0,7), prev=addCivilMonths(m+'-01',-1).slice(0,7);
     S.b.cat={Arriendo:500000};S.b.payDays={Arriendo:5};S.b.payStarts={Arriendo:prev};S.b.payRuleHistory=[];
     buildBud();$('ba_0').value='$550.000';$('pday_0').value='20';$('saveB').click();
     const oldRule=[plannedPaymentDate('Arriendo',prev),paymentState('Arriendo',prev).remaining];
     const currentRule=[plannedPaymentDate('Arriendo',m),paymentState('Arriendo',m).remaining];
     const editedRules=structuredClone(S.b.payRuleHistory);
     save=()=>false;$('ba_0').value='$699.000';$('saveB').click();
     const failedBudget=[S.b.cat.Arriendo,$('ba_0').value,$('msg').textContent];
     $('mp').value='PRUEBA-123';$('mfs').click();
     const failedVehicle=[S.mo.placa||'',$('mp').value,$('msg').textContent];
     save=realSave;
     renderSet();renderCom();$('sd').value='99';$('save-goals').click();const days=$('msg').textContent;
     $('sd').value='22';$('cm_Uber').value='pct';$('cp_Uber').value='150';$('save-commissions').click();const percent=$('msg').textContent;
     S.s.cm=Object.fromEntries(APPS.map(n=>[n,'fix']));S.s.cf=Object.fromEntries(APPS.map(n=>[n,20000]));
     S.b.goal={};const unknown=dailyGoalProjection(m,{apps:{},com:0});
     S.b.goal={app:'Uber'};const fixed=dailyGoalProjection(m,{apps:{},com:0});
     const fuel=S.gc.find(c=>/gasolina/i.test(c));S.g=[{id:10,f:d,v:10000,c:fuel,d:'especial'},{id:11,f:d,v:20000,c:fuel,d:'otra compra'}];
     $('gft').value='moto';$('expense-search').value='especial';renderHist();
     $('gfc').value=fuel;renderHist();const filter=$('expense-breakdown').querySelector('.expense-filter-subtotal').textContent;
     const dup={...S,g:[S.g[0],S.g[0]]};let duplicateError='';
     try{validateMotoBackup(JSON.stringify(dup));}catch(e){duplicateError=e.message}
     const legacy=validateMotoBackup(JSON.stringify({...S,g:[{f:d,v:800,c:fuel}]}));
     const idx=S.m.length;
     S.m.push({id:998,f:'2026-10-01',c:'Caso control',km:1000,v:50000,int:1000},{id:999,f:'2026-08-01',c:'Caso control',km:1000,v:50000,int:1000});
     const chronological=nextM().find(x=>x.c==='Caso control').last;
     S=backup;save();all();$('expense-search').value='';renderHist();
     return {m,prev,oldRule,currentRule,editedRules,failedBudget,failedVehicle,days,percent,unknown:[unknown.commissionKnown,unknown.netMin],fixed:[fixed.commissionMin,fixed.commissionMax],filter,duplicateError,legacyId:legacy.g[0].id,chronological};
   });
   assert.deepEqual(v84.oldRule,[v84.prev+'-05',500000]);
   assert.deepEqual(v84.currentRule,[v84.m+'-20',550000]);
   assert.equal(v84.editedRules.length,1);
   assert.deepEqual(v84.failedBudget.slice(0,2),[550000,'$699.000']);
   assert.match(v84.failedBudget[2],/No se guardó/);
   assert.equal(v84.failedVehicle[0],'');
   assert.equal(v84.failedVehicle[1],'PRUEBA-123');
   assert.match(v84.failedVehicle[2],/No se guardó/);
   assert.match(v84.days,/1 y 31/);assert.match(v84.percent,/0 y 100/);
   assert.deepEqual(v84.unknown,[false,null]);assert.deepEqual(v84.fixed,[20000,20000]);
   assert.match(v84.filter,/10\.000/);assert.match(v84.duplicateError,/duplicado/);
   assert(v84.legacyId>0);assert.equal(v84.chronological,'2026-10-01');

   const checks=await p.evaluate(()=>{
    const t=iso(new Date()),month=t.slice(0,7),name="Prueba pago";
    const last=new Date(+month.slice(0,4),+month.slice(5,7),0).getDate();
    S.b.cat[name]=500000;S.b.payDays[name]=15;S.b.payStarts={[name]:month};
    if(t.slice(8)!==String(last).padStart(2,'0'))S.b.e.push({id:9876,c:name,v:200000,f:month+"-"+last});
    const remaining=paymentState(name,month,t).remaining,value=addCivilMonths("2027-01-31",1);
    const btn={disabled:false,checked:true,dataset:{paymentName:name,paymentMonth:month}};
    updatePaymentStatus({target:{closest:()=>btn}});
    const op=markedPayment(name,month),expense=S.b.e.find(x=>x.id===op.expenseId);
    return {remaining,value,amount:expense?.v,recordDate:expense?.f,t};
   });
   assert.equal(checks.value,'2027-02-28');
   assert.equal(checks.remaining,500000);assert.equal(checks.amount,500000);assert.equal(checks.recordDate,checks.t);
   const pack=await p.evaluate(async()=>{
     const original=URL.createObjectURL,click=HTMLAnchorElement.prototype.click,blobs=[];
     URL.createObjectURL=function(blob){blobs.push(blob);return original.call(URL,blob)};
     HTMLAnchorElement.prototype.click=function(){};
     try{ await downloadPortable(false);await downloadPortable(true);return {out:await Promise.all(blobs.map(b=>b.text())),status:$("msg").textContent}; }
     finally{URL.createObjectURL=original;HTMLAnchorElement.prototype.click=click}
   });
   assert.equal(pack.out.length,2,pack.status);
   assert(!pack.out[0].includes('NOTA-CONTROL-4511'),'empty export leaked a synthetic record');
   assert(pack.out[1].includes('NOTA-CONTROL-4511'),'full export lost synthetic record');
   // Open both self-contained exports with no network or hosted modules available.
   const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'cuentas-portable-'));
   const portableContext=await browser.newContext({offline:true,serviceWorkers:'block'});
   try{
     for(const [index,html] of pack.out.entries()){
       const file=path.join(dir,index?'completa.html':'vacia.html');
       fs.writeFileSync(file,html);
       const exported=await portableContext.newPage(),errors=[];
       exported.on('pageerror',error=>errors.push(error.message));
       await exported.goto(require('node:url').pathToFileURL(file).href);
       await exported.locator('#caja-kpis article').first().waitFor();
       const values=await exported.evaluate(()=>({
         finance:typeof MotoFinance.calculatePeriod==='function',
         net:Number.isFinite(calc().neta),
         persistedSynthetic:S.g.some(x=>x.d==='NOTA-CONTROL-4511')
       }));
       assert.deepEqual(values,{finance:true,net:true,persistedSynthetic:index===1});
       assert.deepEqual(errors,[]);
       await exported.close();
     }
   }finally{
     await portableContext.close();
     fs.rmSync(dir,{recursive:true,force:true});
   }
   if(process.env.MOTO_PREVIEW_DIR)fs.writeFileSync(path.join(process.env.MOTO_PREVIEW_DIR,'Cuentas-de-moto-v82-vista-previa.html'),pack.out[0]);
 }
 await p.locator('nav [data-t=res]').click();
 assert(await p.locator('#kv').isVisible());
 for(const tab of ['ini','reg','gas','res','mot','bud','set']){
  await p.evaluate(tab=>showTab(tab),tab);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),tab+' overflow at '+width);
 }
 // Profile: one pencil, two native pickers, remove to the blank avatar.
 const profile=p.locator('#profile-menu'), pencil=p.locator('#profile-photo-pencil');
 await p.locator('#profile-trigger').click();
 assert(!(await pencil.isVisible()),'photo editing is only for a signed-in account');
 await p.evaluate(()=>switchScope({id:'test-profile',email:'jhon@example.test',user_metadata:{display_name:'Perfil de prueba'}}));
 assert(await pencil.isVisible());
 assert.equal(await p.locator('#profile-avatar-input,#profile-remove-avatar').count(),0);
 assert(!(await p.locator('#profile-photo-library').isVisible()));
 assert.equal(await p.locator('#profile-photo-file').getAttribute('capture'),null);
 assert.equal(await p.locator('#profile-photo-camera').getAttribute('capture'),'user');
 await pencil.click();
 assert.equal(await pencil.getAttribute('aria-expanded'),'true');
 assert(!(await p.locator('#profile-photo-remove').isVisible()));
 assert(await p.locator('#profile-photo-take').isVisible());
 const size=await pencil.boundingBox();assert(size.width>=44&&size.height>=44);
 const available=await p.locator('.profile-popover').boundingBox();assert(available.x>=0&&available.x+available.width<=width+1);
 await p.locator('#profile-photo-library').press('Escape');
 assert.equal(await pencil.getAttribute('aria-expanded'),'false');
 assert(await pencil.evaluate(el=>el===document.activeElement));
 const photo=path.join(root,'icon-192.png');
 for(const [button,input] of [['#profile-photo-library','profile-photo-file'],['#profile-photo-take','profile-photo-camera']]){
   await pencil.click();
   const [picker]=await Promise.all([p.waitForEvent('filechooser'),p.locator(button).click()]);
   assert.equal(await picker.element().getAttribute('id'),input);
   await picker.setFiles(photo);
   await p.waitForFunction(()=>!!document.querySelector('#profile-avatar-preview').getAttribute('src'));
   assert.match(await p.locator('#cloud-auth-msg').textContent(),/guardada/);
   assert.equal(await p.evaluate(()=>parseCache(cacheKey).data.profile.avatar===S.profile.avatar),true);
   assert.equal(await pencil.getAttribute('aria-expanded'),'false');
   await pencil.click();
   assert(await p.locator('#profile-photo-remove').isVisible());
   if(width===390&&process.env.MOTO_PREVIEW_DIR&&input==='profile-photo-camera'){
    await p.screenshot({path:path.join(process.env.MOTO_PREVIEW_DIR,'Foto-perfil-v83.png'),style:'#msg {visibility:hidden}'});
   }
   if(width===390&&input==='profile-photo-file'){
     await p.evaluate(()=>{window.__orig=save;save=()=>false;});
     await p.locator('#profile-photo-remove').click();
     assert.match(await p.locator('#cloud-auth-msg').textContent(),/Se conservó/);
     assert(await p.locator('#profile-avatar-preview').isVisible());
     await p.evaluate(()=>{save=window.__orig;});
   }
   await p.locator('#profile-photo-remove').click();
   assert(!(await p.locator('#profile-avatar-preview').isVisible()));
   assert(await p.locator('#profile-avatar-fallback').isVisible());
   assert.equal(await p.locator('#profile-avatar-badge').count(),0);
   assert.equal(await p.evaluate(()=>Boolean(parseCache(cacheKey).data.profile.avatar)),false);
 }
 await pencil.click();
 await p.evaluate(()=>switchScope(null));
 assert(!(await pencil.isVisible()));
 assert.equal(await pencil.getAttribute('aria-expanded'),'false');
 assert.deepEqual(errors,[]);
 console.log(width,'OK: journey/commission, expenses, navigation and profile photo'+(width===390?', payments/maintenance and separate HTML exports':''));
 await p.close();
 }
}finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});

