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
      const errors=[]; page.on("pageerror",err=>errors.push(err.message));
      await page.route("**/*",route=>route.request().url().startsWith(origin)?route.continue():route.abort());
      await page.goto(origin);
      await page.evaluate(()=>navigator.serviceWorker.ready);
      await page.evaluate(()=>{
        S.m=[{id:1,c:"Aceite de motor",f:"2020-01-01",km:10000,int:2000,v:45000}]; S.mo.km=10000;
        showTab("reg"); $("f").value="2020-01-02";loadDay();
      });
      const fill=(id,v)=>page.locator("#"+id).fill(v);
      await fill("i_Didi","100000");
      await fill("km","1750");
      await page.locator("#addD").click();
      await page.evaluate(()=>showTab("mot"));
      assert.match(await page.locator("#garage-oil-progress strong").innerText(),/Faltan 250 km/);
      await page.evaluate(()=>{showTab("reg");$("f").value="2020-01-02";loadDay();});
      await fill("km","2000");
      await page.locator("#addD").click();
      await page.evaluate(()=>showTab("mot"));
      assert.match(await page.locator("#garage-oil-progress strong").innerText(),/Ya toca/);
      await page.locator("#garage-add-maintenance").click();
      await page.locator("#mcmp").selectOption("Aceite de motor");
      await fill("mf","2020-01-03");await fill("mkm","12000");await fill("mv","45000");
      await page.locator("#addM").click();
      assert.match((await page.locator("#garage-oil-progress strong").innerText()).replace(/\D/g,""),/^2000$/);
      assert.equal(await page.locator("#garage-oil-progress").evaluate(e=>e.scrollWidth>e.clientWidth+1),false);
      assert.deepEqual(errors,[]);
      await page.close();
    }
  }finally{await browser.close();server.close();}
  console.log("OK at 320, 390 and 1280 px: save, replace and reset via maintenance form.");
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
