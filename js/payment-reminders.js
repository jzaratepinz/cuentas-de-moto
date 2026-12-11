/* Opt-in on an installed iPhone/iPad, one receiving device per account. */
(() => {
  const card=$("payment-push-card");
  if(!card||portable)return;
  card.hidden=false;
  const enable=$("payment-push-enable"), disable=$("payment-push-disable"),
    amount=$("payment-push-amount"), oil=$("payment-push-oil"), retry=$("payment-push-retry"), state=$("payment-push-state");
  const key=cloudConfig.paymentPushPublicKey||"";
  const apple=/iPhone|iPod|iPad/.test(navigator.userAgent)||
    (navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
  const installed=()=>navigator.standalone===true||matchMedia("(display-mode: standalone)").matches;
  const deviceEligible=()=>apple&&installed()&&"serviceWorker" in navigator&&"Notification" in window;
  const supported=()=>deviceEligible()&&!!worker?.pushManager;
  const configured=/^B[A-Za-z0-9_-]{86}$/.test(key)&&cloudReady;
  const table="/rest/v1/moto_payment_push";
  let worker=null, row=null, device=null, ready=false, busy=false, request=0, blocked=false;
  const show=(message,canRetry=false)=>{state.textContent=message;retry.hidden=!canRetry;};
  const owner=()=>cloudUser?.id;
  const endpointOf=x=>x?.subscription?.endpoint;
  const thisDevice=()=>!!(device&&endpointOf(row)===device.endpoint);
  // Do not navigate or request permission on load. Permission is requested by the explicit tap.
  navigator.serviceWorker?.ready.then(reg=>{worker=reg;refresh();}).catch(()=>{});
  async function retryStatus(){
    try {
      worker=await navigator.serviceWorker?.getRegistration()||worker;
      if(!worker) worker=await navigator.serviceWorker?.register("./sw.js",{updateViaCache:"none"});
    } catch { /* Leave a concrete status and retry action. */ }
    if(worker) {
      worker.update().catch(()=>{});
      if(!worker.active) {show("Preparando las notificaciones. Espera unos segundos y vuelve a intentar.",true);return;}
    }
    await refresh();
  }
  retry.addEventListener("click",retryStatus);
  const ownerPath=id=>table+"?user_id=eq."+encodeURIComponent(id);
  async function refresh() {
    if(busy)return;
    const seq=++request, id=owner();
    enable.hidden=disable.hidden=true;ready=false;row=null;device=null;
    amount.checked=oil.checked=false;amount.disabled=oil.disabled=true;
    if(!configured){show("La configuración de avisos no está disponible. Si ves Actualizar en Inicio, tócalo y vuelve a Ajustes.");return;}
    if(!id){show("Inicia sesión y sincroniza tus datos para activar los avisos.");return;}
    if(apple&&!installed()){show("Abre la app desde la pantalla de inicio de tu iPhone o iPad.");return;}
    if(!deviceEligible()){show("Para activar avisos, abre Cuentas de Moto desde su icono en un iPhone o iPad compatible.");return;}
    if(!worker?.active){show("Preparando las notificaciones. Si no se habilitan, toca Reintentar.",true);return;}
    if(!worker.pushManager){show("El iPhone no tiene disponibles las notificaciones para esta instalación.",true);return;}
    show("Consultando el estado de los avisos…");
    try {
      const response=await cloudFetch(ownerPath(id)+"&select=subscription,show_amount,oil_enabled");
      if(!response.ok){
        if(seq===request&&id===owner())show(response.status===401?"Tu sesión de Cuentas de Moto venció. Verifica que estés conectado para activar los avisos.":"No se pudo consultar el servicio de avisos. Toca Reintentar.",true);
        return;
      }
      const [saved]=await response.json();
      const sub=worker&&supported()?await worker.pushManager.getSubscription():null;
      if(seq!==request||id!==owner())return;
      row=saved||null;device=sub;ready=true;paint();
    } catch { if(seq===request&&id===owner())show("No se pudieron preparar los avisos. Revisa la conexión y toca Reintentar.",true); }
  }
  function paint() {
    if(!ready)return;
    enable.hidden=!supported()||!worker||Notification.permission==="denied"||blocked;
    disable.hidden=!row;
    enable.disabled=disable.disabled=busy;
    amount.checked=thisDevice()?!!row.show_amount:false;
    oil.checked=thisDevice()&&row.oil_enabled===true;
    amount.disabled=oil.disabled=busy||enable.hidden;
    enable.textContent=thisDevice()?"Guardar preferencias":row?"Activar en este iPhone":"Activar avisos";
    if(blocked){show("No se pudo desvincular el dispositivo anterior. Desactiva allí los avisos antes de vincularlo a otra cuenta.");return;}
    if(supported()&&Notification.permission==="denied"){
      show("El iPhone bloqueó los avisos. Revisa Ajustes del iPhone → Notificaciones → Cuentas de Moto.");return;
    }
    show(thisDevice()?"Avisos activos en este dispositivo. Los avisos usan tus datos sincronizados.":
      row?"Los avisos están activos en otro dispositivo. Activarlos aquí reemplaza ese dispositivo.":
      supported()&&worker?"Desactivados. Llega un aviso por la mañana, dos días antes de los vencimientos.":
      "Actívalos desde Cuentas de Moto instalada en tu iPhone o iPad.");
  }
  enable.addEventListener("click",async()=>{
    const id=owner(), reg=worker, showAmount=amount.checked, oilEnabled=oil.checked;
    if(!ready||busy||!id||!reg||!supported()||blocked)return;
    busy=true;enable.disabled=disable.disabled=amount.disabled=oil.disabled=true;
    let created=null;
    try {
      // subscribe() must be the first privileged action after a tap on iOS.
      let sub=device;
      if(!sub) {
        const applicationServerKey=Uint8Array.from(atob(key.replace(/-/g,"+").replace(/_/g,"/")+"="),x=>x.charCodeAt(0));
        sub=created=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey});
      }
      if(id!==owner())throw Error();
      const response=await cloudFetch(table+"?on_conflict=user_id",{method:"POST",
        headers:{Prefer:"resolution=merge-duplicates,return=minimal"},
        body:JSON.stringify({user_id:id,subscription:sub.toJSON(),show_amount:showAmount,oil_enabled:oilEnabled})});
      if(!response.ok||id!==owner())throw Error();
      busy=false;await refresh();
    }catch{
      if(created)await created.unsubscribe().catch(()=>{});
      busy=false;await refresh();
      if(id===owner()&&Notification.permission!=="denied")show("No se pudieron activar los avisos. Comprueba la conexión y toca Reintentar.",true);
    }
  });
  disable.addEventListener("click",async()=>{
    const id=owner(), sub=thisDevice()?device:null;
    if(!ready||busy||!id||!row)return;
    busy=true;enable.disabled=disable.disabled=amount.disabled=oil.disabled=true;
    try{
      const response=await cloudFetch(ownerPath(id),{method:"DELETE"});
      if(!response.ok||id!==owner())throw Error();
      if(sub)await sub.unsubscribe().catch(()=>{});
      busy=false;await refresh();
    }catch{
      busy=false;await refresh();
      if(id===owner())show("No se pudo desactivar. Los avisos podrían seguir activos.");
    }
  });
  let previousOwner=owner();
  window.addEventListener("cuentasmoto:scopechange",async()=>{
    const prior=previousOwner;previousOwner=owner();++request;
    if(prior&&prior!==owner()&&worker&&supported()){
      blocked=true;
      try{
        const sub=await worker.pushManager.getSubscription();
        if(sub&&!(await sub.unsubscribe()))throw Error();
        blocked=false;
      }catch{/* Do not mix subscriptions across accounts if the OS cannot revoke it. */}
    }
    await refresh();
  });
  $("payment-push-details").addEventListener("toggle",()=>{if($("payment-push-details").open)refresh();});
  window.addEventListener("online",refresh);
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")refresh();});
  if(new URLSearchParams(location.search).get("avisos")==="pagos"){
    const list=$("payment-plan-heading");
    if(list){showTab("ini");requestAnimationFrame(()=>list.scrollIntoView({block:"start"}));}
    const url=new URL(location.href);url.searchParams.delete("avisos");
    try{history.replaceState(history.state,"",url);}catch{}
  }
  if(new URLSearchParams(location.search).get("avisos")==="aceite"){
    showTab("mot");
    requestAnimationFrame(()=>$("garage-oil-title").scrollIntoView({block:"start"}));
    const url=new URL(location.href);url.searchParams.delete("avisos");
    try{history.replaceState(history.state,"",url);}catch{}
  }
  refresh();
})();
