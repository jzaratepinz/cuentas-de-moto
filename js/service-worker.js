/* Recheck the installed shell on reopen without replacing the user's open form. */
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  const pageRelease=Number(document.documentElement.dataset.release);
  const notice=document.getElementById("update-notice");
  let registration=null,lastCheck=0;
  const checkController=()=>navigator.serviceWorker.controller?.postMessage({type:"CHECK_RELEASE"});
  function checkForUpdate(){
    if(!registration||document.visibilityState==="hidden")return;
    checkController();
    if(Date.now()-lastCheck<30000)return;
    lastCheck=Date.now();
    registration.update().catch(()=>{});
  }
  navigator.serviceWorker.addEventListener("controllerchange",checkController);
  navigator.serviceWorker.addEventListener("message",event=>{
    if(event.source!==navigator.serviceWorker.controller||event.data?.type!=="APP_RELEASE")return;
    if(Number(event.data.release)>pageRelease)notice.hidden=false;
  });
  document.getElementById("update-now").addEventListener("click",()=>location.reload());
  document.addEventListener("visibilitychange",checkForUpdate);
  window.addEventListener("pageshow",checkForUpdate);
  window.addEventListener("online",checkForUpdate);
  window.addEventListener("load",()=>{
    navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).then(result=>{
      registration=result;
      checkForUpdate();
    }).catch(()=>statusText("Sin conexión: abre la app una vez con internet para prepararla."));
  });
}
