const {chromium}=require("playwright");
const fs=require("node:fs"),http=require("node:http"),path=require("node:path"),assert=require("node:assert/strict");
const app=path.resolve(__dirname,"..");
const server=http.createServer((req,res)=>{
  const name=new URL(req.url,"http://localhost").pathname.slice(1)||"index.html";
  if(!/^(js\/)?[\w.-]+$/.test(name))return res.writeHead(404).end();
  try{
    res.setHeader("Content-Type",{".html":"text/html",".css":"text/css",".js":"text/javascript",".webmanifest":"application/manifest+json"}[path.extname(name)]||"application/octet-stream");
    res.end(fs.readFileSync(path.join(app,name)));
  }catch{return res.writeHead(404).end();}
});
(async()=>{
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const origin="http://127.0.0.1:"+server.address().port;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/tmp/chromium",args:["--no-sandbox"]});
  try {
    for (const width of [320,390,1280]){
      const page=await browser.newPage({viewport:{width,height:844},timezoneId:"America/Bogota"});
      await page.clock.setFixedTime(new Date("2026-12-22T18:00:00-05:00"));
      const errors=[]; page.on("pageerror",err=>errors.push(err.message));
      await page.route("**/*",route=>route.request().url().startsWith(origin)?route.continue():route.abort());
      await page.goto(origin);
      await page.evaluate(()=>navigator.serviceWorker.ready);
      await page.evaluate(()=>{
        S.m=[{id:1,c:"Aceite de motor",f:"2026-12-15",km:10000,int:2000,v:45000}]; S.mo.km=10000;
        showTab("reg"); $("f").value="2026-12-17";loadDay();
      });
      const fill=(id,v)=>page.locator("#"+id).fill(v);
      await fill("i_Didi","100000");
      await fill("km","1750");
      await page.locator("#addD").click();
      await page.locator("#settings-toggle").click();
      await page.locator("#settings-moto").click();
      assert.match(await page.locator("#garage-oil-progress strong").innerText(),/Faltan 250 km/);
      const before=await page.evaluate(()=>({g:structuredClone(S.g),m:structuredClone(S.m),mo:structuredClone(S.mo),d:structuredClone(S.d),k:structuredClone(S.k)}));
      await page.locator("#garage-oil-edit").click();
      assert.equal(await page.locator("#oil-edit-km").inputValue(),"2000");
      assert.equal(await page.locator("#oil-edit-months").inputValue(),"");
      for (const bad of ["","0","-1","1.5","10000000000000000000"]){
        await fill("oil-edit-km",bad);
        assert.equal(await page.locator("#oil-edit-save").isDisabled(),true);
      }
      await fill("oil-edit-km","2500");
      await fill("oil-edit-months","1201");
      assert.equal(await page.locator("#oil-edit-save").isDisabled(),true);
      await fill("oil-edit-months","6");
      assert.match(await page.locator("#oil-edit-preview").innerText(),/Faltan 750 km/);
      assert.match(await page.locator("#oil-edit-preview").innerText(),/Fecha límite/);
      assert.equal(await page.locator("#garage-oil-dialog").evaluate(e=>{
        const rect=e.getBoundingClientRect();
        return rect.left<0||rect.right>innerWidth||e.scrollWidth>e.clientWidth+1;
      }),false);
      if(width===390&&process.env.OIL_SCREENSHOT){
        await page.waitForFunction(()=>!document.querySelector("#msg").classList.contains("show"));
        await page.screenshot({path:process.env.OIL_SCREENSHOT});
      }
      await page.locator("#oil-edit-cancel").click();
      assert.match(await page.locator("#garage-oil-progress strong").innerText(),/Faltan 250 km/);
      await page.locator("#garage-oil-edit").click();
      await fill("oil-edit-km","2500");
      await fill("oil-edit-months","6");
      await page.evaluate(()=>{window.originalQueueSave=queueSave;queueSave=()=>false;});
      await page.locator("#oil-edit-save").click();
      assert.match(await page.locator("#oil-edit-preview").innerText(),/No se pudo guardar/);
      assert.deepEqual(await page.evaluate(()=>S.m),before.m);
      await page.evaluate(()=>{queueSave=window.originalQueueSave;delete window.originalQueueSave;});
      await page.locator("#oil-edit-save").click();
      assert.match(await page.locator("#garage-oil-progress strong").innerText(),/Faltan 750 km/);
      assert.match(await page.locator("#garage-oil-progress").innerText(),/6 meses/);
      assert.equal(await page.evaluate(()=>nextM().find(r=>r.c==="Aceite de motor").nd),"2027-06-15");
      if(width===390&&process.env.OIL_CARD_SCREENSHOT){
        await page.waitForFunction(()=>!document.querySelector("#msg").classList.contains("show"));
        await page.locator("#garage-oil-title").scrollIntoViewIfNeeded();
        await page.screenshot({path:process.env.OIL_CARD_SCREENSHOT});
      }
      const after=await page.evaluate(()=>({g:S.g,m:S.m,mo:S.mo,d:S.d,k:S.k,iv:S.iv,vehicle:S.vehicles.find(v=>v.id===S.activeVehicleId)}));
      for (const key of ["g","mo","d","k"])assert.deepEqual(after[key],before[key]);
      assert.deepEqual(after.m,[{...before.m[0],int:2500,mes:6}]);
      assert.deepEqual(after.vehicle.m,after.m);
      assert.deepEqual(after.vehicle.iv,after.iv);
      await page.locator("#garage-oil-edit").click();
      await fill("oil-edit-months","");
      await fill("oil-edit-km","2000");
      await page.locator("#oil-edit-save").click();
      assert.equal(await page.evaluate(()=>nextM().find(r=>r.c==="Aceite de motor").nd),undefined);
      assert.match(await page.locator("#garage-oil-progress").innerText(),/Sin límite por meses/);
      assert.match(await page.locator("#garage-oil-progress strong").innerText(),/Faltan 250 km/);
      await page.evaluate(()=>{showTab("reg");$("f").value="2026-12-17";loadDay();});
      await fill("km","2000");
      await page.locator("#addD").click();
      await page.evaluate(()=>showTab("mot"));
      assert.match(await page.locator("#garage-oil-progress strong").innerText(),/Ya toca/);
      await page.locator("#garage-add-maintenance").click();
      await page.locator("#mcmp").selectOption("Aceite de motor");
      await fill("mf","2026-12-19");await fill("mkm","12000");await fill("mv","45000");
      await page.locator("#addM").click();
      assert.match((await page.locator("#garage-oil-progress strong").innerText()).replace(/\D/g,""),/^2000$/);
      // A second vehicle gets its own oil settings; never alter the first bike.
      const first=await page.evaluate(()=>structuredClone(S.vehicles.find(v=>v.id===S.activeVehicleId)));
      await page.locator("#garage-sheet summary").click();
      page.once("dialog",dialog=>dialog.accept());
      await page.locator("#add-vehicle").click();
      assert.equal(await page.locator("#garage-oil-edit").isVisible(),false);
      if(!await page.locator("#garage-maintenance").evaluate(e=>e.open))
        await page.locator("#garage-add-maintenance").click();
      await page.locator("#mcmp").selectOption("Aceite de motor");
      await fill("mf","2026-12-20");await fill("mkm","5000");await fill("mv","40000");
      await page.locator("#addM").click();
      await page.locator("#garage-oil-edit").click();
      await fill("oil-edit-km","1600");
      await page.locator("#oil-edit-save").click();
      assert.match(await page.locator("#garage-oil-progress").innerText(),/1[.,]600/);
      assert.deepEqual(await page.evaluate(id=>S.vehicles.find(v=>v.id===id),first.id),first);
      // Check that local persistence survives reload and vehicle switch.
      await page.reload();
      await page.locator("#settings-toggle").click();
      await page.locator("#settings-moto").click();
      assert.match(await page.locator("#garage-oil-progress").innerText(),/1[.,]600/);
      if(!await page.locator("#garage-sheet").evaluate(e=>e.open))
        await page.locator("#garage-sheet summary").click();
      await page.locator("#vehicle-select").selectOption(first.id);
      assert.match(await page.locator("#garage-oil-progress").innerText(),/2[.,]000/);
      assert.equal(await page.locator("#garage-oil-progress").evaluate(e=>e.scrollWidth>e.clientWidth+1),false);
      assert.deepEqual(errors,[]);
      await page.close();
    }
  }finally{await browser.close();server.close();}
  console.log("OK at 320, 390 and 1280 px: navigation, edit, cancellation, validation, month clearing, storage reload, vehicle isolation, maintenance reset.");
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
