/* Offline static shell only. Never reload an open form on activation. */
const RELEASE=87;
const CACHE="cuentas-moto-iphone-v"+RELEASE;
const root=new URL("./",self.location.href);
const versioned=path=>path+"?v="+RELEASE;
const appFiles=["index.html",versioned("js/finance.js"),versioned("app.js"),versioned("styles.css"),versioned("audit-design.css"),versioned("js/bootstrap.js"),versioned("js/wallets.js"),versioned("js/expenses.js"),versioned("js/date-ui.js"),versioned("js/cloud.js"),versioned("js/service-worker.js"),"supabase-config.js","manifest.webmanifest","icon.svg","icon-180.png","icon-192.png","icon-512.png"];
const assets=new Set(appFiles.map(path=>new URL(path,root).href));
const index=new URL("index.html",root);
self.addEventListener("install",event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll([...assets])).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("cuentas-moto-iphone-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch",event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=="GET"||url.origin!==root.origin)return;
  if(request.mode==="navigate"&&(url.pathname===root.pathname||url.pathname===index.pathname)){
    if(["code","access_token","error"].some(key=>url.searchParams.has(key)))return;
    event.respondWith(fetch(request).catch(async()=>{
      const cache=await caches.open(CACHE);
      return (await cache.match(index.href))||Response.error();
    }));
  }else if(assets.has(url.href)){
    event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(request))||fetch(request)));
  }
});
