/* Offline shell and payment notifications. Never reload an open form on activation. */
const RELEASE=102;
const CACHE="cuentas-moto-iphone-v"+RELEASE;
const root=new URL("./",self.location.href);
const versioned=path=>path+"?v="+RELEASE;
const appFiles=["index.html",versioned("js/finance.js"),versioned("js/daily-operation.js"),versioned("app.js"),versioned("js/oil-mileage.js"),versioned("styles.css"),versioned("audit-design.css"),versioned("js/bootstrap.js"),versioned("js/wallets.js"),versioned("js/expenses.js"),versioned("js/date-ui.js"),versioned("js/cloud.js"),versioned("js/payment-reminders.js"),versioned("js/service-worker.js"),versioned("supabase-config.js"),"manifest.webmanifest","icon.svg","icon-180.png","icon-192.png","icon-512.png"];
const assets=new Set(appFiles.map(path=>new URL(path,root).href));
const index=new URL("index.html",root);
async function htmlRelease(response){
  return Number((await response.clone().text()).match(/<html\b[^>]*\bdata-release="(\d+)"/i)?.[1]||0);
}
async function navigate(request){
  let response;
  try{
    response=await fetch(request,{cache:"reload"});
    if(response.ok&&await htmlRelease(response)>=RELEASE)return response;
    if(!response.ok&&response.status<500)return response;
  }catch{/* Preserve a working offline shell when navigation cannot reach the network. */}
  const cache=await caches.open(CACHE);
  return (await cache.match(index.href))||response||Response.error();
}
self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    // GitHub Pages caches HTML separately from the new worker and its versioned assets.
    const responses=await Promise.all([...assets].map(async url=>{
      const response=await fetch(url,{cache:"reload"});
      if(!response.ok)throw Error("No se pudo preparar "+url);
      if(url===index.href&&await htmlRelease(response)!==RELEASE)throw Error("El HTML aún no corresponde a esta versión.");
      return [url,response];
    }));
    const cache=await caches.open(CACHE);
    await Promise.all(responses.map(([url,response])=>cache.put(url,response)));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate",event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("cuentas-moto-iphone-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener("message",event=>{
  if(event.data?.type==="CHECK_RELEASE")event.source?.postMessage({type:"APP_RELEASE",release:RELEASE});
});
self.addEventListener("fetch",event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=="GET"||url.origin!==root.origin)return;
  if(request.mode==="navigate"&&(url.pathname===root.pathname||url.pathname===index.pathname)){
    if(["code","access_token","error"].some(key=>url.searchParams.has(key)))return;
    event.respondWith(navigate(request));
  }else if(assets.has(url.href)){
    event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(request))||fetch(request)));
  }
});

self.addEventListener("push",event=>{
  let payload=null;
  try{payload=event.data?.json();}catch{/* Always show a visible notice. */}
  const kind=payload?.kind==="oil"?"oil":"payments";
  const body=(payload?.kind==="oil"||payload?.kind==="payments")&&typeof payload.body==="string"
    ?payload.body.slice(0,220):"Revisa tus próximos pagos.";
  event.waitUntil(self.registration.showNotification("Cuentas de Moto",{
    body,icon:new URL("icon-192.png",root).href,
    tag:kind==="oil"?"cuentas-moto-aceite":"cuentas-moto-pagos",data:{kind}
  }));
});
self.addEventListener("notificationclick",event=>{
  const kind=event.notification.data?.kind;
  if(kind!=="payments"&&kind!=="oil")return;
  event.notification.close();
  event.waitUntil((async()=>{
    const tabs=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    const current=tabs.find(tab=>{
      const u=new URL(tab.url);
      return u.origin===root.origin&&(u.pathname===root.pathname||u.pathname===index.pathname);
    });
    if(current){await current.focus();return;} // Never interrupt an in-progress entry.
    const payments=new URL(root);payments.searchParams.set("avisos",kind==="oil"?"aceite":"pagos");
    await self.clients.openWindow(payments.href);
  })());
});
