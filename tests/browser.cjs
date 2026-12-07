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
 }
 await p.locator('nav [data-t=res]').click();
 assert(await p.locator('#kv').isVisible());
 assert.deepEqual(errors,[]);
 console.log(width,'OK: journey/commission, expenses, navigation'+(width===390?', payments/maintenance and separate HTML exports':''));
 await p.close();
 }
}finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});

