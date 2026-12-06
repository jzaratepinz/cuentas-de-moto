/* Account profile, authentication, cloud synchronization, avatar, and responsive amount helpers. Loaded in document order after app.js. */
const cacheKey = K + "_cloud", authKey = K + "_auth", ownerKey = K + "_owner", recoveryKey = K + "_recovery";
const cloudConfig = window.CUENTASMOTO_CLOUD || {};
const cloudReady = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(cloudConfig.url || "") && Boolean(cloudConfig.anonKey);
let revision = 0, dirty = false, busy = false, conflict = false, cloudSession = null, cloudUser = null, cloudRecovery = null;
const statusText = text => { $("cst").textContent = text; };
const authStatus = text => { $("cloud-auth-msg").textContent = text; };
function renderProfileMenu() {
  const name = String(cloudUser?.user_metadata?.display_name || "").trim() || cloudUser?.email?.split("@")[0] || "Mi perfil";
  $("profile-name-label").textContent = name;
  $("cloud-user").textContent = cloudUser?.email || "";
  const nameInput = $("profile-display-name");
  if (document.activeElement !== nameInput) nameInput.value = cloudUser?.user_metadata?.display_name || "";
  const avatar = cloudUser ? (S?.profile?.avatar || "") : "";
  const badge = $("profile-avatar-badge"), preview = $("profile-avatar-preview"), fallback = $("profile-avatar-fallback");
  const avatarFrame = preview.parentElement;
  if (avatar) { badge.src = avatar; badge.hidden = false; preview.src = avatar; avatarFrame.classList.add("has-avatar"); }
  else { badge.removeAttribute("src"); badge.hidden = true; preview.removeAttribute("src"); avatarFrame.classList.remove("has-avatar"); }
  $("profile-trigger").title = cloudUser ? "Mi perfil · " + name : "Iniciar sesión";
  $("profile-trigger").setAttribute("aria-label", cloudUser ? "Abrir perfil de " + name : "Iniciar sesión para abrir el perfil");
}
function setCloudUI() {
  $("cloud-config-warning").hidden = cloudReady;
  $("cloud-config-warning").textContent = cloudReady ? "" : "La sincronización todavía no está conectada. Configura el proyecto de nube para activar el acceso desde otros dispositivos.";
  $("cloud-signed-out").hidden = Boolean(cloudUser);
  $("cloud-signed-in").hidden = !cloudUser;
  if(!portable) statusText(cloudUser ? "Sesión iniciada · " + cloudUser.email : cloudReady ? "Inicia sesión para sincronizar entre dispositivos" : "Datos guardados en este dispositivo · nube por configurar");
  renderProfileMenu();
}
function saveSession(session) {
  if(session?.access_token && !session.expires_at) session.expires_at=Math.floor(Date.now()/1000)+Number(session.expires_in||3600);
  cloudSession = session;
  try { session ? localStorage.setItem(authKey, JSON.stringify(session)) : localStorage.removeItem(authKey); } catch {}
}
async function authCall(path, body) {
  const response = await fetch(cloudConfig.url.replace(/\/$/, "") + "/auth/v1/" + path, {method:"POST",headers:{"Content-Type":"application/json",apikey:cloudConfig.anonKey},body:JSON.stringify(body)});
  const payload = await response.json().catch(()=>({}));
  if (!response.ok) throw Error(payload.msg || payload.message || payload.error_description || payload.error || "No se pudo completar el acceso.");
  return payload;
}
async function refreshSession() {
  if (!cloudSession?.refresh_token) return false;
  try { saveSession(await authCall("token?grant_type=refresh_token", {refresh_token:cloudSession.refresh_token})); return Boolean(cloudSession?.access_token); }
  catch { saveSession(null); cloudUser=null; setCloudUI(); return false; }
}
async function ensureSession() {
  if (!cloudSession) { try { cloudSession=JSON.parse(localStorage.getItem(authKey)||"null"); } catch {} }
  if (!cloudSession?.access_token) return false;
  if (Number(cloudSession.expires_at||0) < Math.floor(Date.now()/1000)+60) return refreshSession();
  return true;
}
async function cloudFetch(path, options={}) {
  if (!await ensureSession()) throw Error("Inicia sesión para sincronizar.");
  const send = () => fetch(cloudConfig.url.replace(/\/$/, "") + path, { ...options, headers:{apikey:cloudConfig.anonKey,Authorization:"Bearer " + cloudSession.access_token,"Content-Type":"application/json",...(options.headers||{})} });
  let response=await send();
  if (response.status===401 && await refreshSession()) response=await send();
  return response;
}
function stableJson(value, omitTimestamp=false) {
  if (Array.isArray(value)) return "[" + value.map(item => stableJson(item)).join(",") + "]";
  if (value && typeof value === "object") {
    const keys=Object.keys(value).filter(key => !(omitTimestamp && key==="ts")).sort();
    return "{" + keys.map(key => JSON.stringify(key) + ":" + stableJson(value[key])).join(",") + "}";
  }
  return JSON.stringify(value);
}
async function connectAccount(session) {
  const savedOwner=localStorage.getItem(ownerKey);
  if (savedOwner && savedOwner!==session.user.id) { saveSession(null); throw Error("Esta copia está vinculada a otro correo. Descarga primero una copia de seguridad antes de cambiar de cuenta."); }
  saveSession(session); cloudUser=session.user; localStorage.setItem(ownerKey,cloudUser.id); setCloudUI();
  const local=JSON.parse(localStorage.getItem(cacheKey)||"null");
  let localData=local?.data ?? null;
  if (!localData && _raw) { try { localData=JSON.parse(_raw); } catch {} }
  const hasLocal=Boolean(localData);
  const remote=await readAccount();
  if (remote.data) {
    const sameCopy=hasLocal && stableJson(localData,true)===stableJson(remote.data,true);
    if (hasLocal && !sameCopy) { revision=remote.version; markConflict(); }
    else { displayData(remote.data); revision=remote.version; dirty=false; persist(); }
  } else if (hasLocal) { revision=0; dirty=true; persist(); await synchronize(); }
  else { revision=0; dirty=false; persist(); statusText("Cuenta conectada · sin registros todavía"); }
}
$("cloud-auth-form").onsubmit=async event=>{
  event.preventDefault();
  if(!cloudReady){authStatus("La cuenta de nube aún no está configurada.");return;}
  const email=$("cloud-email").value.trim(),password=$("cloud-password").value;
  const action=event.submitter?.value||"login",login=$("cloud-login"),signup=$("cloud-signup");
  if(action==="signup"&&password.length<8){authStatus("La contraseña debe tener al menos 8 caracteres.");$("cloud-password").focus();return;}
  login.disabled=true;signup.disabled=true;
  authStatus(action==="signup"?"Creando cuenta…":"Conectando…");
  try {
    if(action==="signup"){
      const session=await authCall("signup",{email,password});
      if(session.access_token&&session.user){await connectAccount(session);authStatus("Cuenta creada y conectada.");}
      else authStatus("Cuenta creada. Confirma el correo y luego inicia sesión.");
    }else{
      await connectAccount(await authCall("token?grant_type=password",{email,password}));
      authStatus("Sesión iniciada.");
    }
  }catch(e){authStatus(e.message||"No se pudo completar el acceso.");}
  finally{login.disabled=false;signup.disabled=false;}
};
async function initPasswordRecovery() {
  if (portable) return;
  const params = new URLSearchParams(location.hash.slice(1));
  if (params.get("error")) {
    history.replaceState(null, document.title, location.pathname + location.search);
    showTab("set");
    authStatus("El enlace venció o no es válido. Solicita otro desde “¿Olvidaste tu contraseña?”");
    return;
  }
  if (params.get("type") === "recovery") {
    const accessToken = params.get("access_token"), refreshToken = params.get("refresh_token");
    if (accessToken && refreshToken) {
      cloudRecovery = {access_token:accessToken, refresh_token:refreshToken, token_type:params.get("token_type")||"bearer", expires_in:Number(params.get("expires_in")||3600), expires_at:Number(params.get("expires_at")||0)||Math.floor(Date.now()/1000)+Number(params.get("expires_in")||3600)};
      try { sessionStorage.setItem(recoveryKey, JSON.stringify(cloudRecovery)); } catch {}
    }
    history.replaceState(null, document.title, location.pathname + location.search);
  } else if (!cloudRecovery) {
    try { cloudRecovery = JSON.parse(sessionStorage.getItem(recoveryKey)||"null"); } catch {}
  }
  if (!cloudRecovery?.access_token) return;
  showTab("set");
  try {
    const response = await fetch(cloudConfig.url.replace(/\/$/, "") + "/auth/v1/user", {headers:{apikey:cloudConfig.anonKey,Authorization:"Bearer "+cloudRecovery.access_token}});
    const user = await response.json().catch(()=>({}));
    if (!response.ok) throw Error("El enlace venció o ya fue utilizado. Solicita uno nuevo para cambiar la contraseña.");
    cloudRecovery.user = user;
    try { sessionStorage.setItem(recoveryKey, JSON.stringify(cloudRecovery)); } catch {}
    $("cloud-recovery-open").hidden = false;
    $("profile-menu").open = true;
    $("cloud-recovery-dialog").showModal();
  } catch(e) {
    cloudRecovery = null;
    try { sessionStorage.removeItem(recoveryKey); } catch {}
    $("cloud-recovery-open").hidden = true;
    authStatus(e.message || "El enlace no es válido. Solicita uno nuevo para cambiar la contraseña.");
  }
}
$("cloud-forgot").onclick = async () => {
  if (!cloudReady) { authStatus("La cuenta de nube aún no está configurada."); return; }
  const emailField = $("cloud-email"), email = emailField.value.trim(), button = $("cloud-forgot");
  if (!email) { authStatus("Escribe tu correo para enviarte el enlace de recuperación."); $("cloud-email").focus(); return; }
  if (!emailField.checkValidity()) { emailField.reportValidity(); return; }
  button.disabled = true;
  authStatus("Enviando enlace…");
  const redirectTo = location.origin + location.pathname + location.search;
  try {
    await authCall("recover?redirect_to=" + encodeURIComponent(redirectTo), {email});
    authStatus("Si el correo corresponde a una cuenta, recibirás un enlace para cambiar la contraseña.");
  } catch(e) { authStatus(e.message || "No se pudo enviar el enlace de recuperación."); }
  finally { button.disabled = false; }
};
$("cloud-recovery-open").onclick = () => { if (cloudRecovery) $("cloud-recovery-dialog").showModal(); };
$("cloud-recovery-later").onclick = () => $("cloud-recovery-dialog").close();
$("cloud-recovery-form").onsubmit = async event => {
  event.preventDefault();
  const password = $("cloud-new-password").value, confirmation = $("cloud-confirm-password").value;
  if (password.length < 8) { $("cloud-recovery-msg").textContent = "Usa al menos 8 caracteres."; return; }
  if (password !== confirmation) { $("cloud-recovery-msg").textContent = "Las contraseñas no coinciden."; $("cloud-confirm-password").focus(); return; }
  if (!cloudRecovery?.access_token) { $("cloud-recovery-msg").textContent = "El enlace venció. Solicita uno nuevo."; return; }
  const save = $("cloud-save-password"); save.disabled = true; $("cloud-recovery-msg").textContent = "Guardando contraseña…";
  try {
    const response = await fetch(cloudConfig.url.replace(/\/$/, "") + "/auth/v1/user", {method:"PUT",headers:{apikey:cloudConfig.anonKey,Authorization:"Bearer "+cloudRecovery.access_token,"Content-Type":"application/json"},body:JSON.stringify({password})});
    const result = await response.json().catch(()=>({}));
    if (!response.ok) throw Error(result.msg || result.message || result.error_description || result.error || "No se pudo cambiar la contraseña.");
    const session = cloudRecovery;
    cloudRecovery = null;
    try { sessionStorage.removeItem(recoveryKey); } catch {}
    $("cloud-recovery-open").hidden = true;
    $("cloud-recovery-dialog").close();
    $("cloud-new-password").value = ""; $("cloud-confirm-password").value = "";
    try { await connectAccount(session); authStatus("Contraseña actualizada. Sesión iniciada."); }
    catch { saveSession(null); cloudUser = null; setCloudUI(); authStatus("Contraseña actualizada. Inicia sesión con tu nueva contraseña."); }
  } catch(e) { $("cloud-recovery-msg").textContent = e.message; }
  finally { save.disabled = false; }
};
$("profile-save-name").onclick = async () => {
  const displayName = $("profile-display-name").value.trim();
  if (!displayName) { authStatus("Escribe un nombre para tu perfil."); $("profile-display-name").focus(); return; }
  authStatus("Guardando perfil…");
  try {
    const response = await cloudFetch("/auth/v1/user", {method:"PUT",body:JSON.stringify({data:{...(cloudUser.user_metadata||{}),display_name:displayName}})});
    const result = await response.json().catch(()=>({}));
    if (!response.ok) throw Error(result.msg || result.message || result.error_description || "No se pudo guardar el nombre.");
    cloudUser = result; renderProfileMenu(); authStatus("Nombre actualizado.");
  } catch(e) { authStatus(e.message); }
};
async function resizeProfileAvatar(file) {
  if (file.size > 8 * 1024 * 1024) throw Error("La foto debe pesar menos de 8 MB.");
  if (file.type && !file.type.startsWith("image/")) throw Error("Selecciona un archivo de imagen.");
  const source = await new Promise((resolve,reject) => { const reader=new FileReader(); reader.onload=()=>resolve(String(reader.result||"")); reader.onerror=()=>reject(Error("No se pudo leer la foto.")); reader.readAsDataURL(file); });
  const image = await new Promise((resolve,reject) => { const img=new Image(); img.onload=()=>resolve(img); img.onerror=()=>reject(Error("No se pudo abrir la imagen.")); img.src=source; });
  if (!image.naturalWidth || !image.naturalHeight) throw Error("La foto no tiene dimensiones válidas.");
  const size=180, scale=Math.max(size/image.naturalWidth,size/image.naturalHeight), width=Math.round(image.naturalWidth*scale), height=Math.round(image.naturalHeight*scale);
  const canvas=document.createElement("canvas"); canvas.width=size; canvas.height=size;
  const context=canvas.getContext("2d"); if(!context) throw Error("El navegador no pudo procesar la foto.");
  context.drawImage(image,(size-width)/2,(size-height)/2,width,height);
  let quality=.72, result=canvas.toDataURL("image/jpeg",quality);
  while(result.length>120000 && quality>.42){quality-=.08;result=canvas.toDataURL("image/jpeg",quality);}
  if(result.length>120000) throw Error("La foto quedó muy pesada. Prueba con otra imagen.");
  return result;
}
$("profile-avatar-input").onchange = async event => {
  const file=event.target.files?.[0]; if(!file) return;
  authStatus("Guardando foto…");
  try { const avatar=await resizeProfileAvatar(file); if(!S.profile)S.profile={}; S.profile.avatar=avatar; save(); renderProfileMenu(); authStatus("Foto de perfil guardada y sincronizando."); }
  catch(e) { authStatus(e.message); }
  finally { event.target.value=""; }
};
$("profile-remove-avatar").onclick = () => {
  if(S.profile) delete S.profile.avatar;
  save(); renderProfileMenu(); authStatus("Foto de perfil eliminada.");
};
$("profile-password-form").onsubmit = async event => {
  event.preventDefault();
  const password=$("profile-new-password").value, confirmation=$("profile-confirm-password").value;
  if(password.length<8){authStatus("Usa al menos 8 caracteres.");return;}
  if(password!==confirmation){authStatus("Las contraseñas no coinciden.");$("profile-confirm-password").focus();return;}
  const button=event.currentTarget.querySelector('button[type="submit"]'); button.disabled=true; authStatus("Actualizando contraseña…");
  try {
    const response=await cloudFetch("/auth/v1/user",{method:"PUT",body:JSON.stringify({password})});
    const result=await response.json().catch(()=>({}));
    if(!response.ok)throw Error(result.msg||result.message||result.error_description||"No se pudo cambiar la contraseña.");
    $("profile-new-password").value="";$("profile-confirm-password").value="";authStatus("Contraseña actualizada.");
  } catch(e) { authStatus(e.message); }
  finally { button.disabled=false; }
};
$("cloud-logout").onclick=async()=>{
  try { if(await ensureSession()) await fetch(cloudConfig.url.replace(/\/$/,"")+"/auth/v1/logout",{method:"POST",headers:{apikey:cloudConfig.anonKey,Authorization:"Bearer "+cloudSession.access_token}}); } catch {}
  saveSession(null); cloudUser=null; conflict=false; resolveButton.hidden=true; setCloudUI(); statusText("Sesión cerrada · copia local conservada");
};
setCloudUI();
if (portable) $("profile-menu").hidden = true;
document.addEventListener("click", event => { if (!$("profile-menu").contains(event.target)) $("profile-menu").open = false; });
function persist() {
  try {
    localStorage.setItem(cacheKey, JSON.stringify({ revision, dirty, data:S }));
    return true;
  } catch { return false; }
}
function displayData(data) {
  if (data.clearedAt) clearLegacyCopies();
  S = data; fix(); syncApps(); buildBud(); buildDay(); loadDay(); all(); loadPartQuote();
  renderProfileMenu();
}
try {
  const cached = JSON.parse(localStorage.getItem(cacheKey));
  if (cached) {
    $("export-full").disabled = false;
    revision = cached.revision; dirty = cached.dirty; displayData(cached.data);
  } else dirty = Boolean(_raw);
} catch {}
if (settingsMigrated) { dirty=true; persist(); }
function updateHeaderDate() { const now = new Date(); const full = fd(iso(now)); const compact = new Intl.DateTimeFormat("es-CO", {weekday:"short", day:"2-digit", month:"short"}).format(now).replace(/\\./g, ""); $("today").textContent = window.matchMedia("(max-width: 480px)").matches ? compact : full; $("today").setAttribute("aria-label", full); } updateHeaderDate(); window.addEventListener("resize", updateHeaderDate, {passive:true});
const resolveButton = document.createElement("button");
resolveButton.type = "button"; resolveButton.className = "sec"; resolveButton.hidden = true;
resolveButton.textContent = "Revisar versiones";
$("cst").after(resolveButton);
function markConflict() {
  conflict = true; resolveButton.hidden = false;
  resolveButton.textContent = "Revisar copias";
  statusText("Hay copias por revisar. No se reemplazó ningún dato.");
}
resolveButton.onclick = async () => {
  try {
    const remote = await readAccount();
    const choice = prompt("Escribe NUBE para reemplazar esta copia con la de tu cuenta, o LOCAL para reemplazar la copia de la nube con la de este dispositivo. Puedes descargar un respaldo desde Ajustes antes de continuar.");
    if (!choice || !["NUBE","LOCAL"].includes(choice.trim().toUpperCase())) return;
    if (choice.trim().toUpperCase() === "NUBE" && remote.data) { displayData(remote.data); dirty=false; }
    revision=remote.version; conflict=false; resolveButton.hidden=true; persist(); synchronize();
  } catch { statusText("Sin conexión. Vuelve a intentar."); }
};
async function readAccount() {
  const response = await cloudFetch("/rest/v1/cuentas?id=eq."+encodeURIComponent(cloudUser.id)+"&select=version,data&limit=1",{cache:"no-store"});
  if (!response.ok) throw Error("read");
  const rows=await response.json();
  return rows[0] || {version:0,data:null};
}
function queueSave() {
  dirty = true; const cached = persist();
  if (portable) { statusText(cached ? "Guardado en este dispositivo" : "No se pudo guardar en este dispositivo"); return; }
  if(!cloudReady || !cloudUser){statusText(cached ? (cloudReady ? "Guardado en este dispositivo · inicia sesión para sincronizar" : "Guardado en este dispositivo · nube por configurar") : "No se pudo guardar en este dispositivo");return;}
  statusText(cached ? "Cambios pendientes de sincronizar…" : "Guardando en la nube…");
  if(conflict) markConflict(); else synchronize();
}
async function synchronize() {
  if (portable) { statusText("Archivo local · sin sincronización"); return; }
  if(!cloudReady || !cloudUser) return;
  if (busy || conflict) return;
  busy = true;
  try {
    if (!dirty) {
      const remote = await readAccount();
      if (dirty && revision !== remote.version) return markConflict();
      if (!dirty && remote.version !== revision && remote.data) displayData(remote.data);
      revision = remote.version; persist();
    }
    while (dirty) {
      const snapshot = JSON.stringify(S);
      const result = await cloudFetch("/rest/v1/rpc/sync_cuenta",{method:"POST",body:JSON.stringify({p_version:revision,p_data:JSON.parse(snapshot)})});
      if(result.status === 409) return markConflict();
      if(!result.ok) { const error=await result.json().catch(()=>({})); if(error.code==="40001") return markConflict(); throw Error(error.message||"write"); }
      revision=(await result.json()).version;
      dirty = JSON.stringify(S) !== snapshot;
      persist();
    }
    $("export-full").disabled = false;
    statusText("✓ Sincronizado · "+new Intl.DateTimeFormat("es-CO",{dateStyle:"short",timeStyle:"short"}).format(new Date(S.ts||Date.now())));
  } catch {
    statusText(dirty ? (persist() ? "Guardado en este dispositivo · nube pendiente" : "Pendiente de guardar · mantén esta página abierta") : "Sin conexión con la nube");
  } finally { busy=false; }
}
async function restoreCloudSession() {
  if(!cloudReady || portable || cloudRecovery) return;
  if(await ensureSession()) {
    try {
      const response=await cloudFetch("/auth/v1/user",{method:"GET"});
      if(response.ok){
        cloudUser=await response.json();
        const savedOwner=localStorage.getItem(ownerKey);
        if(savedOwner && savedOwner!==cloudUser.id){saveSession(null);cloudUser=null;setCloudUI();statusText("La copia local pertenece a otra cuenta. No se sincronizó.");return;}
        localStorage.setItem(ownerKey,cloudUser.id);setCloudUI();await synchronize();
      }
    }
    catch { statusText("Sin conexión con la nube · copia local conservada"); }
  }
}
initPasswordRecovery();
restoreCloudSession();
window.addEventListener("online",synchronize);
window.addEventListener("focus",synchronize);
setInterval(()=>{if(dirty && !document.hidden) synchronize()},15000);
synchronize();
// Measure the rendered glyphs so the fit also respects the active system font.
function fitAmounts() {
  document.querySelectorAll(".sec-tab.on .tile .num, .sec-tab.on .big").forEach(el => {
    if (!el.clientWidth) return;
    el.style.removeProperty("--fit");
    el.removeAttribute("data-fit");
    const range = document.createRange();
    range.selectNodeContents(el);
    const width = range.getBoundingClientRect().width;
    if (width <= el.clientWidth) return;
    const size = parseFloat(getComputedStyle(el).fontSize);
    el.style.setProperty("--fit", Math.floor(size * (el.clientWidth - 1) / width) + "px");
    el.dataset.fit = "";
  });
}
let fitFrame;
function scheduleFit() {
  cancelAnimationFrame(fitFrame);
  fitFrame = requestAnimationFrame(fitAmounts);
}
new ResizeObserver(scheduleFit).observe(document.body);
new MutationObserver(scheduleFit).observe(document.body, {
  childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class"]
});
document.fonts.ready.then(scheduleFit);
scheduleFit();

function clearLegacyCopies() {
  localStorage.removeItem(K);
  localStorage.removeItem(K + "_bak");
}
$("reset-data").onclick = async () => {
  const result = $("reset-result");
  if (busy || conflict) {
    result.textContent = conflict ? "Revisa las versiones antes de limpiar los datos." : "Espera a que termine la sincronización.";
    return;
  }
  const scope = portable || !cloudUser ? "este dispositivo" : "tu cuenta y sus dispositivos sincronizados";
  if (prompt("Se borrarán los movimientos, saldos, datos de la moto y ajustes de " + scope + ". Para confirmar, escribe BORRAR.") !== "BORRAR") return;
  const empty = {s:{}, d:[], g:[], p27:{soat:0,tec:0,imp:0,seg:0}, clearedAt:Date.now()};
  busy = true;
  document.body.inert = true;
  try {
    if (!portable && cloudUser) {
      const response = await cloudFetch("/rest/v1/rpc/sync_cuenta", {method:"POST", body:JSON.stringify({p_version:revision,p_data:empty})});
      if (response.status === 409) { markConflict(); result.textContent = "Revisa las versiones antes de limpiar los datos."; return; }
      if (!response.ok) throw Error("reset");
      revision = (await response.json()).version;
    }
    S = empty;
    dirty = false;
    localStorage.removeItem(cacheKey);
    clearLegacyCopies();
    if (!persist()) throw Error("storage");
    location.reload();
  } catch {
    result.textContent = "No se pudo confirmar la limpieza. Revisa la conexión y el almacenamiento del navegador.";
  } finally {
    busy = false;
    document.body.inert = false;
  }
};

/** Builds a single-file offline copy, embedding local CSS/scripts/icons and including personal state only on explicit data export. */
async function downloadPortable(includeData) {
  const json = includeData ? JSON.stringify(S).replace(/</g, "\\u003c") : "null";
  try {
    let html = document.documentElement.outerHTML;
    const resources = await Promise.all([
      ...Array.from(document.querySelectorAll('link[rel="stylesheet"]')).map(async element => {
        const response = await fetch(element.href);
        if (!response.ok) throw Error("style");
        return {element, markup:element.outerHTML, content:await response.text(), type:"style"};
      }),
      ...Array.from(document.querySelectorAll("script[src]")).map(async element => {
        const response = await fetch(element.src);
        if (!response.ok) throw Error("script");
        return {element, markup:element.outerHTML, content:await response.text(), type:"script"};
      }),
      ...Array.from(document.querySelectorAll('img[src], link[rel="icon"], link[rel="apple-touch-icon"]')).map(async element => {
        const attribute = element.hasAttribute("src") ? "src" : "href";
        const url = new URL(element.getAttribute(attribute), location.href);
        if (url.origin !== location.origin || url.protocol === "data:") return null;
        const response = await fetch(url);
        if (!response.ok) throw Error("image");
        const blob = await response.blob();
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let binary = "";
        for (let offset=0; offset<bytes.length; offset+=0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset+0x8000));
        return {element, markup:element.outerHTML, content:"data:"+(blob.type||"application/octet-stream")+";base64,"+btoa(binary), type:"image", attribute};
      })
    ]);
    resources.filter(Boolean).forEach(resource => {
      let replacement;
      if (resource.type === "style") replacement="<style>\n"+resource.content.replace(/<\/style/gi, match => "\\x3C"+match.slice(1))+"\n</style>";
      else if (resource.type === "script") replacement="<script>\n"+resource.content.replace(/<\/script/gi, match => "\\x3C"+match.slice(1))+"\n</script>";
      else replacement=resource.markup.replace(resource.element.getAttribute(resource.attribute),resource.content);
      html=html.replace(resource.markup,()=>replacement);
    });
    const manifest = document.querySelector('link[rel="manifest"]');
    if (manifest) html=html.replace(manifest.outerHTML,"");
    html=html
      .replace(/<html lang="es"(?: data-portable="[^"]*")?/, '<html lang="es" data-portable="' + crypto.randomUUID() + '"')
      .replace(/(<script id="portable-data" type="application\/json">)[\s\S]*?(<\/script>)/,
        (_, open, close) => open + json + close);
    const link = document.createElement("a");
    const url = URL.createObjectURL(new Blob([html], {type:"text/html;charset=utf-8"}));
    link.href = url;
    link.download = "Cuentas-de-moto-" + (includeData ? "con-datos-" + iso(new Date()) : "sin-datos") + ".html";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch { msg("No se pudo descargar el archivo."); }
}
$("export-full").onclick = () => downloadPortable(true);
$("export-empty").onclick = () => downloadPortable(false);
