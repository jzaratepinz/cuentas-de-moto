/* Account profile, authentication, cloud synchronization, avatar, and responsive amount helpers. Loaded in document order after app.js. */
const legacyCacheKey = K + "_cloud", authKey = K + "_auth", ownerKey = K + "_owner", recoveryKey = K + "_recovery";
const cloudConfig = window.CUENTASMOTO_CLOUD || {};
const cloudReady = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(cloudConfig.url || "") && Boolean(cloudConfig.anonKey);
const scopedKey = id => K + "_v2:" + (id ? "account:" + encodeURIComponent(id) : "guest");
let cacheKey = portable ? legacyCacheKey : scopedKey(null);
let activeGeneration=0, stalledLocal=false, unreadableCache=false, pendingReset=null, migrationWarning=false;
let revision = 0, dirty = false, busy = false, conflict = false, cloudSession = null, cloudUser = null, cloudRecovery = null;
let refreshJob = null;
function currentBackupKey() { return portable ? K + "_bak" : cacheKey + ":initial"; }
function freshData() { return {s:{galon:15500,kmgal:110,mant:120,fijos:0,dias:26},d:[],g:[]}; }
function usableData(data) { return data && data.s && typeof data.s === "object" && !Array.isArray(data.s) && Array.isArray(data.d) && Array.isArray(data.g); }
function parseCache(key) {
  const raw=localStorage.getItem(key);
  if(!raw) return null;
  const cached=JSON.parse(raw);
  if(!usableData(cached?.data)) throw Error("La copia local no se pudo leer; no se reemplazó.");
  return cached;
}
function migrateLegacyCache() {
  if (portable) return;
  const legacyPhone="cuentasmoto-portatil-iphone";
  for (const source of [K,legacyPhone]) {
    const oldOwner=localStorage.getItem(source+"_owner");
    let cachedSession=null;
    try { cachedSession=JSON.parse(localStorage.getItem(source+"_auth")||"null"); } catch {}
    const destination=scopedKey(oldOwner || cachedSession?.user?.id || null);
    const oldBackup=localStorage.getItem(source+"_bak"), oldRaw=localStorage.getItem(source);
    const previous=localStorage.getItem(source+"_cloud");
    const name=source===K ? "web" : "iphone";
    if (previous || oldRaw || oldBackup) {
      if (previous) {
        if (!localStorage.getItem(destination)) {
          const cache=parseCache(source+"_cloud");
          localStorage.setItem(destination, JSON.stringify({...cache,dirty:Boolean(cache.dirty || !cache.revision)}));
        } else if (localStorage.getItem(destination)!==previous) {
          localStorage.setItem(destination+":legacy:"+name, previous);
        }
      } else if (oldRaw && !localStorage.getItem(destination)) {
        const data=JSON.parse(oldRaw);
        if (!usableData(data)) throw Error("La copia anterior se conservó sin migrar.");
        localStorage.setItem(destination,JSON.stringify({revision:0,dirty:true,data}));
      }
      const initial=oldBackup || oldRaw;
      if(initial) {
        const initialKey=destination+":initial";
        if(!localStorage.getItem(initialKey)) localStorage.setItem(initialKey,initial);
        else if(localStorage.getItem(initialKey)!==initial) localStorage.setItem(destination+":legacy-initial:"+name,initial);
      }
      if(oldRaw && oldBackup && oldRaw!==oldBackup) localStorage.setItem(destination+":legacy-raw:"+name,oldRaw);
    }
    if (source!==K && !localStorage.getItem(authKey) && cachedSession?.access_token && cachedSession.user?.id && (!oldOwner || oldOwner===cachedSession.user.id)) {
      localStorage.setItem(authKey,JSON.stringify(cachedSession));
    }
    // Remove legacy unscoped keys only after every piece has a scoped copy.
    [source+"_cloud",source,source+"_bak",source+"_owner"].forEach(key => localStorage.removeItem(key));
    if(source!==K) localStorage.removeItem(source+"_auth");
  }
}
const statusText = text => { $("cst").textContent = text; };
const authStatus = text => { $("cloud-auth-msg").textContent = text; };
function renderProfileMenu() {
  const name = String(cloudUser?.user_metadata?.display_name || "").trim() || cloudUser?.email?.split("@")[0] || "Mi perfil";
  $("profile-name-label").textContent = name;
  $("cloud-user").textContent = cloudUser?.email || "";
  const nameInput = $("profile-display-name");
  if (document.activeElement !== nameInput) nameInput.value = cloudUser?.user_metadata?.display_name || "";
  const avatar = cloudUser && validReceipt(S?.profile?.avatar) ? S.profile.avatar : "";
  const badge = $("profile-avatar-badge"), preview = $("profile-avatar-preview");
  const avatarFrame = preview.parentElement;
  if (avatar) { badge.src = avatar; badge.hidden = false; preview.src = avatar; avatarFrame.classList.add("has-avatar"); }
  else { badge.removeAttribute("src"); badge.hidden = true; preview.removeAttribute("src"); avatarFrame.classList.remove("has-avatar"); }
  $("profile-photo-remove").hidden = !avatar;
  $("profile-trigger").title = cloudUser ? "Mi perfil · " + name : "Iniciar sesión";
  $("profile-trigger").setAttribute("aria-label", cloudUser ? "Abrir perfil de " + name : "Iniciar sesión para abrir el perfil");
}
function setCloudUI() {
  $("cloud-config-warning").hidden = cloudReady;
  $("cloud-config-warning").textContent = cloudReady ? "" : "La sincronización todavía no está conectada. Configura el proyecto de nube para activar el acceso desde otros dispositivos.";
  $("cloud-signed-out").hidden = Boolean(cloudUser);
  $("cloud-signed-in").hidden = !cloudUser;
  $("settings-profile").closest(".settings-account").hidden = portable;
  $("settings-account-state").textContent = cloudUser ? "Sesión iniciada" : "Sin sesión iniciada";
  if(!portable) statusText(cloudUser ? "Sesión iniciada · " + cloudUser.email : cloudReady ? "Inicia sesión para sincronizar entre dispositivos" : "Datos guardados en este dispositivo · nube por configurar");
  renderProfileMenu();
}
function saveSession(session) {
  if(session?.access_token && !session.expires_at) session.expires_at=Math.floor(Date.now()/1000)+Number(session.expires_in||3600);
  cloudSession = session;
  // Keep the refreshable session across app restarts, but not the full user
  // profile or extra provider metadata. Account identity is verified on resume.
  try {
    if(!session) localStorage.removeItem(authKey);
    else localStorage.setItem(authKey, JSON.stringify({
      access_token:session.access_token,refresh_token:session.refresh_token,
      expires_at:session.expires_at,user:{id:session.user?.id}
    }));
  } catch {}
}
const supabaseRequest=(path,options)=>fetch(cloudConfig.url.replace(/\/$/,"")+path,{
  ...options,credentials:"omit",cache:"no-store",redirect:"error"
});
async function authCall(path, body) {
  const response = await supabaseRequest("/auth/v1/" + path, {method:"POST",headers:{"Content-Type":"application/json",apikey:cloudConfig.anonKey},body:JSON.stringify(body)});
  const payload = await response.json().catch(()=>({}));
  if (!response.ok) { const error=Error(payload.msg || payload.message || payload.error_description || payload.error || "No se pudo completar el acceso."); error.httpStatus=response.status; throw error; }
  return payload;
}
async function refreshSession() {
  const session=cloudSession, generation=activeGeneration;
  if (!session?.refresh_token) return false;
  if (refreshJob?.session===session) return refreshJob.promise;
  const promise=(async()=>{
    try {
      const refreshed=await authCall("token?grant_type=refresh_token", {refresh_token:session.refresh_token});
      if (cloudSession !== session || generation !== activeGeneration || !refreshed?.access_token) return false;
      if (cloudUser && refreshed.user?.id && refreshed.user.id !== cloudUser.id) { leaveAccount(); return false; }
      saveSession(refreshed); return true;
    } catch(e) {
      // A failed or offline refresh must not discard an identified user's local drafts.
      if (cloudSession===session && generation===activeGeneration && e.httpStatus && e.httpStatus < 500) leaveAccount();
      return false;
    }
  })();
  refreshJob={session,promise};
  try { return await promise; } finally { if(refreshJob?.promise===promise) refreshJob=null; }
}
async function ensureSession() {
  if (!cloudSession?.access_token) return false;
  if (Number(cloudSession.expires_at||0) < Math.floor(Date.now()/1000)+60) return refreshSession();
  return true;
}
async function cloudFetch(path, options={}) {
  const generation=activeGeneration;
  if (!await ensureSession() || generation!==activeGeneration) throw Error("Inicia sesión para sincronizar.");
  const send = () => supabaseRequest(path, { ...options, headers:{apikey:cloudConfig.anonKey,Authorization:"Bearer " + cloudSession.access_token,"Content-Type":"application/json",...(options.headers||{})} });
  let response=await send();
  if (response.status===401 && generation===activeGeneration && await refreshSession() && generation===activeGeneration) response=await send();
  if (generation!==activeGeneration) throw Error("Cambió la sesión. Vuelve a intentarlo dentro de tu cuenta.");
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
  if(!session?.access_token || !session?.user?.id) throw Error("No se pudo verificar la cuenta.");
  saveSession(session);
  if (cloudUser?.id !== session.user.id) switchScope(session.user);
  else { cloudUser=session.user; setCloudUI(); }
  $("cloud-password").value="";
  await synchronize();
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
const AUTH_QUERY_FIELDS=["access_token","refresh_token","id_token","provider_token","provider_refresh_token","token","token_hash","code","type","token_type","expires_in","expires_at","error","error_code","error_description"];
function readRecoveryLink() {
  if(portable)return {requested:false};
  // Old releases stored recovery credentials for the tab. Clear those once
  // without using them; recovery now lives only in the open document.
  try { sessionStorage.removeItem(recoveryKey); } catch {}
  const url=new URL(location.href),fragment=new URLSearchParams(url.hash.slice(1));
  const requested=fragment.get("type")==="recovery"||fragment.has("error")||url.searchParams.has("error");
  const hasError=url.searchParams.has("error")||fragment.has("error");
  const authFragment=AUTH_QUERY_FIELDS.some(key=>fragment.has(key));
  const authQuery=AUTH_QUERY_FIELDS.some(key=>url.searchParams.has(key));
  if(authFragment||authQuery){
    for(const key of AUTH_QUERY_FIELDS)url.searchParams.delete(key);
    if(authFragment)url.hash="";
    history.replaceState(history.state, document.title,url.pathname+url.search+url.hash);
  }
  return {requested, bad:hasError||!cloudReady,
    accessToken:fragment.get("access_token"),
    expiresAt:Number(fragment.get("expires_at")),expiresIn:Number(fragment.get("expires_in")||3600)};
}
function setRecoveryMessage(text) {
  $("profile-menu").open=true;
  authStatus(text);
}
let recoveryLinkGeneration=0;
async function initPasswordRecovery(link) {
  if (!link.requested) return;
  const generation=++recoveryLinkGeneration;
  cloudRecovery=null;$("cloud-recovery-open").hidden=true;
  $("cloud-recovery-account").textContent="";
  if($("cloud-recovery-dialog").open)$("cloud-recovery-dialog").close();
  if (link.bad||!link.accessToken) {
    setRecoveryMessage("El enlace venció o no es válido. Solicita otro desde “¿Olvidaste tu contraseña?”");
    return;
  }
  const now=Math.floor(Date.now()/1000);
  const recovery={accessToken:link.accessToken,
    expiresAt:link.expiresAt||now+link.expiresIn,verified:false};
  try {
    if(!Number.isSafeInteger(recovery.expiresAt)||recovery.expiresAt<=now)throw Error("El enlace venció. Solicita uno nuevo para cambiar la contraseña.");
    const response=await supabaseRequest("/auth/v1/user",{headers:{apikey:cloudConfig.anonKey,Authorization:"Bearer "+recovery.accessToken}});
    const user=await response.json().catch(()=>({}));
    if(generation!==recoveryLinkGeneration)return;
    if(!response.ok||!user?.id)throw Error("El enlace venció o ya fue utilizado. Solicita uno nuevo para cambiar la contraseña.");
    recovery.verified=true;
    $("cloud-recovery-account").textContent=user.email ? "Cuenta a recuperar: " + user.email : "Cuenta vinculada al enlace de recuperación";
    cloudRecovery=recovery;
    $("cloud-recovery-open").hidden=false;
    $("profile-menu").open=true;
    $("cloud-recovery-dialog").showModal();
  }catch(error){
    if(generation!==recoveryLinkGeneration)return;
    cloudRecovery=null;
    $("cloud-recovery-open").hidden=true;
    setRecoveryMessage(error.message||"El enlace no es válido. Solicita uno nuevo para cambiar la contraseña.");
  }
}
$("cloud-forgot").onclick = async () => {
  if (!cloudReady) { authStatus("La cuenta de nube aún no está configurada."); return; }
  const emailField = $("cloud-email"), email = emailField.value.trim(), button = $("cloud-forgot");
  if (!email) { authStatus("Escribe tu correo para enviarte el enlace de recuperación."); $("cloud-email").focus(); return; }
  if (!emailField.checkValidity()) { emailField.reportValidity(); return; }
  button.disabled = true;
  authStatus("Enviando enlace…");
  const redirectTo = new URL("./",location.href).href;
  try {
    await authCall("recover?redirect_to=" + encodeURIComponent(redirectTo), {email});
    authStatus("Si el correo corresponde a una cuenta, recibirás un enlace para cambiar la contraseña.");
  } catch(e) { authStatus(e.message || "No se pudo enviar el enlace de recuperación."); }
  finally { button.disabled = false; }
};
$("cloud-recovery-open").onclick = () => { if (cloudRecovery) $("cloud-recovery-dialog").showModal(); };
$("cloud-recovery-later").onclick = () => $("cloud-recovery-dialog").close();
$("cloud-recovery-dialog").addEventListener("close", () => {
  $("cloud-recovery-form").reset();
  $("cloud-recovery-msg").textContent="";
});
$("cloud-recovery-form").onsubmit = async event => {
  event.preventDefault();
  const password = $("cloud-new-password").value, confirmation = $("cloud-confirm-password").value;
  if (password.length < 8) { $("cloud-recovery-msg").textContent = "Usa al menos 8 caracteres."; return; }
  if (password !== confirmation) { $("cloud-recovery-msg").textContent = "Las contraseñas no coinciden."; $("cloud-confirm-password").focus(); return; }
  const session=cloudRecovery;
  if(!session?.verified||session.expiresAt<=Math.floor(Date.now()/1000)){
    cloudRecovery=null;$("cloud-recovery-open").hidden=true;
  $("cloud-recovery-account").textContent="";
    $("cloud-recovery-dialog").close();
    setRecoveryMessage("El enlace venció. Solicita uno nuevo.");
    return;
  }
  const save = $("cloud-save-password"); save.disabled = true; $("cloud-recovery-msg").textContent = "Guardando contraseña…";
  try {
    const response = await supabaseRequest("/auth/v1/user", {method:"PUT",headers:{apikey:cloudConfig.anonKey,Authorization:"Bearer "+session.accessToken,"Content-Type":"application/json"},body:JSON.stringify({password})});
    const result = await response.json().catch(()=>({}));
    if (!response.ok) throw Error(result.msg || result.message || result.error_description || result.error || "No se pudo cambiar la contraseña.");
    if(cloudRecovery!==session)return;
    cloudRecovery = null;
    $("cloud-recovery-open").hidden = true;
    $("cloud-recovery-dialog").close();
    $("cloud-recovery-account").textContent="";
    // Recovery proves access only for this password reset. Do not promote the
    // link credentials into a persisted sign-in or load that account’s data.
    setRecoveryMessage(cloudUser ? "Contraseña actualizada. No se cambió la cuenta abierta." : "Contraseña actualizada. Inicia sesión con tu nueva contraseña.");
  } catch(e) { if(cloudRecovery===session && $("cloud-recovery-dialog").open) $("cloud-recovery-msg").textContent = e.message; }
  finally { save.disabled = false; }
};
$("profile-save-name").onclick = async () => {
  const generation=activeGeneration, displayName = $("profile-display-name").value.trim();
  if (!displayName) { authStatus("Escribe un nombre para tu perfil."); $("profile-display-name").focus(); return; }
  authStatus("Guardando perfil…");
  try {
    const response = await cloudFetch("/auth/v1/user", {method:"PUT",body:JSON.stringify({data:{...(cloudUser.user_metadata||{}),display_name:displayName}})});
    const result = await response.json().catch(()=>({}));
    if (!response.ok) throw Error(result.msg || result.message || result.error_description || "No se pudo guardar el nombre.");
    if(generation===activeGeneration && result.id===cloudUser?.id) { cloudUser = result; if(cloudSession) saveSession({...cloudSession,user:result}); renderProfileMenu(); authStatus("Nombre actualizado."); }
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
// Separate pickers let mobile users select an existing image or open the front camera.
const photoPencil=$("profile-photo-pencil"), photoActions=$("profile-photo-actions");
const photoInputs=[$("profile-photo-file"),$("profile-photo-camera")];
let photoBusy=false;
function showPhotoActions(open,restoreFocus=false) {
  const visible=Boolean(open&&cloudUser&&$("profile-menu").open);
  photoActions.hidden=!visible;
  photoPencil.setAttribute("aria-expanded",String(visible));
  if(restoreFocus&&cloudUser&&$("profile-menu").open)photoPencil.focus();
}
function setPhotoBusy(value){
  photoBusy=value;
  for(const id of ["profile-photo-library","profile-photo-take","profile-photo-remove"])$(id).disabled=value;
}
photoPencil.onclick=()=>showPhotoActions(photoActions.hidden);
$("profile-photo-library").onclick=()=>photoInputs[0].click();
$("profile-photo-take").onclick=()=>photoInputs[1].click();
$("profile-menu").addEventListener("toggle",()=>{
  if(!$("profile-menu").open)showPhotoActions(false);
});
$("profile-menu").addEventListener("keydown",event=>{
  if(event.key==="Escape"&&!photoActions.hidden){
    event.preventDefault();event.stopPropagation();showPhotoActions(false,true);
  }
});
window.addEventListener("cuentasmoto:scopechange",()=>{
  showPhotoActions(false);
  for(const input of photoInputs)input.value="";
  setPhotoBusy(false);
});
function saveProfilePhoto(avatar){
  const before=structuredClone(S);
  if(!S.profile)S.profile={};
  if(avatar) S.profile.avatar=avatar;
  else delete S.profile.avatar;
  if(!commitEdit(before))throw Error("No se pudo guardar el cambio. Se conservó tu foto anterior.");
  renderProfileMenu();
}
async function pickProfilePhoto(event){
  const input=event.currentTarget, file=input.files?.[0];
  input.value=""; // A user can choose the same file again after cancelling or removing it.
  if(!file||!cloudUser||photoBusy)return;
  const generation=activeGeneration, owner=cloudUser.id;
  const stillOwner=()=>generation===activeGeneration&&cloudUser?.id===owner;
  setPhotoBusy(true);
  authStatus("Preparando foto…");
  try{
    const avatar=await resizeProfileAvatar(file);
    if(!stillOwner())return;
    saveProfilePhoto(avatar);
    showPhotoActions(false,true);
    authStatus("Foto de perfil guardada en este dispositivo.");
  } catch(error) {
    if(stillOwner())authStatus(error.message);
  } finally {
    if(stillOwner())setPhotoBusy(false);
  }
}
for(const input of photoInputs)input.addEventListener("change",pickProfilePhoto);
$("profile-photo-remove").onclick=()=>{
  if(!cloudUser||!S?.profile?.avatar||photoBusy)return;
  try {
    saveProfilePhoto("");
    showPhotoActions(false,true);
    authStatus("Foto de perfil eliminada.");
  } catch(error) { authStatus(error.message); }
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
$("cloud-logout").onclick=()=>{
  const session=cloudSession;
  leaveAccount();
  $("profile-menu").open=false;
  statusText("Sesión cerrada · datos de la cuenta ocultos");
  // Use only the captured account token. Local logout never waits for connectivity.
  if(session?.access_token) supabaseRequest("/auth/v1/logout",{method:"POST",headers:{apikey:cloudConfig.anonKey,Authorization:"Bearer "+session.access_token}}).catch(()=>{});
};
setCloudUI();
if (portable) $("profile-menu").hidden = true;
function persist() {
  try {
    localStorage.setItem(cacheKey, JSON.stringify({revision,dirty,conflict,pendingReset,data:S}));
    return true;
  } catch { return false; }
}
function displayData(data) {
  if (!usableData(data)) throw Error("No se pudo comprobar el formato de los datos.");
  S = data; fix(); syncApps(); buildBud(); buildDay(); loadDay(); all(); loadPartQuote();
  renderProfileMenu();
}
function switchScope(user, initialPortable=false) {
  activeGeneration++;
  busy=false; stalledLocal=false; unreadableCache=false; dirty=false; revision=0; conflict=false; pendingReset=null; settingsMigrated=false;
  cloudUser=user || null;
  cacheKey=portable ? legacyCacheKey : scopedKey(cloudUser?.id);
  let cached;
  try { cached = parseCache(cacheKey); }
  catch { stalledLocal=true; unreadableCache=true; }
  if(cached) {
    revision=Number(cached.revision)||0; dirty=Boolean(cached.dirty);
    conflict=Boolean(cached.conflict); pendingReset=cached.pendingReset||null;
  }
  // Cancel open editors so no draft from the previous scope can affect the new one.
  for (const dialog of document.querySelectorAll("dialog[open]")) dialog.close();
  window._rc=0;
  const importText=$("imp"); if(importText) importText.value="";
  for(const id of ["profile-new-password","profile-confirm-password"]) if($(id)) $(id).value="";
  window.dispatchEvent(new Event("cuentasmoto:scopechange"));
  displayData(cached?.data || (initialPortable ? S : freshData()));
  if(typeof clearExpenseForm==="function")clearExpenseForm();
  resetVehicleEditors();
  resolveButton.hidden=!cloudUser || !conflict;
  $("export-full").disabled=!(cached || initialPortable);
  setCloudUI();
  if(settingsMigrated && cached && !stalledLocal) { dirty=true; persist(); }
  if(stalledLocal) statusText("La copia local no se pudo leer. No se ha reemplazado.");
  else if (cloudUser && conflict) markConflict();
  else if (cloudUser && pendingReset) statusText("El borrado está pendiente de confirmar.");
}
function leaveAccount() {
  saveSession(null);
  if(cloudUser) switchScope(null);
  else { activeGeneration++; setCloudUI(); }
}
function updateHeaderDate() { const now = new Date(); const full = fd(iso(now)); const compact = new Intl.DateTimeFormat("es-CO", {weekday:"short", day:"2-digit", month:"short"}).format(now).replace(/\\./g, ""); $("today").textContent = window.matchMedia("(max-width: 480px)").matches ? compact : full; $("today").setAttribute("aria-label", full); } updateHeaderDate(); window.addEventListener("resize", updateHeaderDate, {passive:true});
const resolveButton = document.createElement("button");
resolveButton.type = "button"; resolveButton.className = "sec"; resolveButton.hidden = true;
resolveButton.textContent = "Revisar versiones";
$("cst").after(resolveButton);
function markConflict() {
  conflict=true; resolveButton.hidden=false; persist();
  statusText("Hay copias por revisar. No se reemplazó ningún dato.");
}
resolveButton.onclick=async()=>{
  if (busy || !cloudUser || stalledLocal) return;
  const generation=activeGeneration;
  busy=true;
  let shouldSync=false;
  try {
    const remote=await readAccount();
    if(generation!==activeGeneration) return;
    const choice=prompt("Escribe NUBE para usar la versión de tu cuenta, o LOCAL para enviar la que ves en este dispositivo. Descarga un respaldo antes si necesitas conservar ambas. Un borrado pendiente se cancela y debe confirmarse de nuevo.");
    if(!choice || !["NUBE","LOCAL"].includes(choice.trim().toUpperCase())) return;
    const keepLocal=choice.trim().toUpperCase()==="LOCAL";
    const previous={data:S,revision,dirty,conflict,pendingReset};
    const next=keepLocal ? S : remote.data || freshData();
    S=next; revision=remote.version; dirty=keepLocal; conflict=false; pendingReset=null;
    if(!persist()){
      ({data:S,revision,dirty,conflict,pendingReset}=previous);
      statusText("No se pudo guardar la elección en este navegador."); return;
    }
    if(!keepLocal) { displayData(next); if(next.clearedAt) clearLegacyCopies(); $("export-full").disabled=false; }
    resolveButton.hidden=true;
    shouldSync=true;
  } catch { if(generation===activeGeneration) statusText("No se pudo revisar la nube. Tus datos locales siguen aquí."); }
  finally { if(generation===activeGeneration) { busy=false; if(shouldSync) synchronize(); } }
};
async function readAccount() {
  const id=cloudUser?.id;
  if(!id) throw Error("Falta iniciar sesión.");
  const response=await cloudFetch("/rest/v1/cuentas?id=eq."+encodeURIComponent(id)+"&select=version,data&limit=1",{cache:"no-store"});
  if(!response.ok) throw Error("No se pudo leer la nube.");
  const rows=await response.json();
  if(!Array.isArray(rows)) throw Error("Respuesta inválida.");
  if(!rows.length) return {version:0,data:null};
  const version=Number(rows[0].version);
  const data=rows[0].data;
  if(!Number.isSafeInteger(version) || version<0 || !usableData(data)) throw Error("La copia en nube no tiene un formato válido.");
  return {version,data};
}
function queueSave() {
  if (unreadableCache) { statusText("La copia local no se pudo leer. No se reemplazó el original."); return false; }
  if (pendingReset) { statusText("Espera a que se confirme el borrado pendiente."); return false; }
  const wasDirty=dirty;
  dirty=true;
  const cached=persist();
  if(!cached) {
    dirty=wasDirty;
    stalledLocal=true;
    statusText("No se pudo guardar en este dispositivo. No se envió a la nube."); return false;
  }
  stalledLocal=false;
  $("export-full").disabled=false;
  if(portable) { statusText("Guardado en este dispositivo"); return true; }
  if(!cloudReady || !cloudUser) { statusText("Guardado en este dispositivo · datos de invitado"); return true; }
  if(conflict) markConflict();
  else { statusText("Cambios pendientes de sincronizar…"); synchronize(); }
  return true;
}
async function writeRevision(expected,data) {
  const response=await cloudFetch("/rest/v1/rpc/sync_cuenta",{method:"POST",body:JSON.stringify({p_version:expected,p_data:data})});
  const result=await response.json().catch(()=>({}));
  if(response.status===409 || result.code==="40001") return null;
  const version=Number(result.version);
  if(!response.ok || !Number.isSafeInteger(version) || version<=expected) throw Error("No se pudo confirmar la sincronización.");
  return version;
}
const equalCopy=(a,b)=>Boolean(a&&b&&stableJson(a,true)===stableJson(b,true));
async function settleReset(preset,generation) {
  let remote=await readAccount();
  if(generation!==activeGeneration) return false;
  if(!equalCopy(remote.data,preset.data)) {
    if(remote.version!==preset.version) { markConflict(); return false; }
    const next=await writeRevision(preset.version,preset.data);
    if(generation!==activeGeneration) return false;
    if(next===null) { markConflict(); return false; }
    remote={version:next,data:preset.data};
  }
  revision=remote.version; dirty=false; pendingReset=null;
  displayData(remote.data);
  if(!persist()) { stalledLocal=true; statusText("La nube confirmó el borrado. No se pudo actualizar la copia local."); return false; }
  clearLegacyCopies();
  const result=$("reset-result");
  if(result) result.textContent="Datos borrados.";
  return true;
}
async function synchronize() {
  if(portable || !cloudReady || !cloudUser || busy || conflict || stalledLocal) return;
  const generation=activeGeneration;
  busy=true;
  try {
    if(pendingReset && !await settleReset(pendingReset,generation)) return;
    if(generation!==activeGeneration) return;
    if(!dirty) {
      const remote=await readAccount();
      if(generation!==activeGeneration || stalledLocal) return;
      if(dirty && revision!==remote.version) { markConflict(); return; }
      if(!dirty && remote.version!==revision) {
        const next=remote.data || freshData();
        displayData(next); revision=remote.version;
        if(!persist()) { stalledLocal=true; statusText("No se pudo conservar la copia en este navegador."); return; }
        if(next.clearedAt) clearLegacyCopies();
      }
    }
    while(dirty && !stalledLocal && generation===activeGeneration) {
      const snapshot=JSON.stringify(S), expected=revision;
      let version=await writeRevision(expected,JSON.parse(snapshot));
      if(generation!==activeGeneration || stalledLocal) return;
      if(version===null) {
        // A network failure may have hidden a successful previous write. Only
        // resolve it automatically when the remote snapshot is identical.
        const remote=await readAccount();
        if(generation!==activeGeneration || stalledLocal) return;
        if(!equalCopy(remote.data,JSON.parse(snapshot))) { markConflict(); return; }
        version=remote.version;
      }
      revision=version; dirty=JSON.stringify(S)!==snapshot;
      if(!persist()) { dirty=true; stalledLocal=true; statusText("No se pudo confirmar la copia local. Vuelve a guardar cuando haya espacio."); return; }
    }
    if(generation!==activeGeneration) return;
    if(!stalledLocal) {
      $("export-full").disabled=false;
      statusText("✓ Sincronizado");
    }
  } catch {
    if(generation===activeGeneration) statusText(pendingReset ? "Borrado pendiente · conserva la página o inicia sesión de nuevo para comprobarlo." : dirty ? "Guardado en este dispositivo · nube pendiente" : "Sin conexión con la nube");
  } finally { if(generation===activeGeneration) busy=false; }
}
async function restoreCloudSession() {
  if(!cloudReady || portable || cloudRecovery) return;
  const generation=activeGeneration;
  try {
    const stored=JSON.parse(localStorage.getItem(authKey)||"null");
    if(!stored?.access_token) return;
    cloudSession=stored;
    const response=await cloudFetch("/auth/v1/user",{method:"GET"});
    if(generation!==activeGeneration) return;
    if(!response.ok) { if(response.status===401) leaveAccount(); return; }
    const user=await response.json();
    if(generation!==activeGeneration || !user?.id) return;
    await connectAccount({...cloudSession,user});
  } catch {
    if(generation===activeGeneration && !cloudUser) statusText("No se pudo comprobar la sesión. Los datos de tu cuenta siguen ocultos.");
  }
}
try { migrateLegacyCache(); } catch { migrationWarning=true; }
switchScope(null,portable);
if(migrationWarning) statusText("No se pudo trasladar una copia anterior. Los datos originales no se borraron.");
{
  const link=readRecoveryLink();
  if(link.requested)initPasswordRecovery(link);
  else restoreCloudSession();
}
window.addEventListener("hashchange",()=>{const link=readRecoveryLink();if(link.requested)initPasswordRecovery(link);});
window.addEventListener("online",synchronize);
window.addEventListener("focus",synchronize);
window.addEventListener("storage",event=>{
  if(event.key!==authKey || portable) return;
  if(!event.newValue) { if(cloudUser || cloudSession) leaveAccount(); return; }
  try { if(JSON.parse(event.newValue)?.user?.id!==cloudUser?.id && cloudUser) { cloudSession=null;switchScope(null);statusText("La cuenta cambió en otra pestaña. Inicia sesión para continuar."); } }
  catch {}
});
setInterval(()=>{if((dirty || pendingReset) && !document.hidden) synchronize()},15000);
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
  try {
    if(portable) { localStorage.removeItem(K); localStorage.removeItem(K+"_bak"); }
    else {
      const keys=Array.from({length:localStorage.length},(_,i)=>localStorage.key(i));
      for(const key of keys) if(key?.startsWith(cacheKey+":")) localStorage.removeItem(key);
    }
  } catch { /* The active cache is already cleared; no other scope is touched. */ }
}
$("reset-data").onclick = async () => {
  const result=$("reset-result");
  if(busy || conflict || pendingReset || stalledLocal) {
    result.textContent=conflict ? "Revisa las versiones antes de limpiar los datos." : pendingReset ? "Ya hay un borrado pendiente de confirmar." : stalledLocal ? "Resuelve el guardado local antes de limpiar." : "Espera a que termine la sincronización.";
    return;
  }
  const scope = portable || !cloudUser ? "este dispositivo" : "tu cuenta y sus dispositivos sincronizados";
  if(prompt("Se borrarán los movimientos, saldos, datos de la moto y ajustes de " + scope + ". Para confirmar, escribe BORRAR.")!=="BORRAR") return;
  const empty={s:{},d:[],g:[],p27:{soat:0,tec:0,imp:0,seg:0},clearedAt:Date.now()};
  if(!portable && cloudUser) {
    pendingReset={version:revision,data:empty};
    if(!persist()) { pendingReset=null; result.textContent="No se pudo registrar el borrado en tu dispositivo."; return; }
    result.textContent="Comprobando el borrado con la nube…";
    await synchronize();
    if(conflict) result.textContent="La nube cambió. Revisa las versiones y confirma el borrado nuevamente si procede.";
    else if(pendingReset) result.textContent="El borrado quedó pendiente. Conservamos los datos hasta confirmarlo.";
    return;
  }
  const previous=S, previousDirty=dirty, previousRevision=revision;
  S=empty; dirty=false; revision=0;
  if(!persist()) { S=previous; dirty=previousDirty; revision=previousRevision; result.textContent="No se pudo guardar el borrado en este navegador."; return; }
  displayData(empty); clearLegacyCopies(); result.textContent="Datos borrados en este dispositivo.";
};

/** Builds a single-file copy from the static application, never from the visible account. */
const PORTABLE_POLICY = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'";
const PORTABLE_TEMPLATE_MAX = 6 * 1024 * 1024;
const portableJSON = value => JSON.stringify(value).replace(/</g, "\\u003c");
let portableTemplatePromise;
function createExportScript(doc, id, value) {
  const script = doc.createElement("script");
  script.id = id;
  script.type = "application/json";
  script.textContent = portableJSON(value);
  return script;
}
function inspectPortableTemplate(html, offline) {
  if (typeof html !== "string" || html.length > PORTABLE_TEMPLATE_MAX) throw Error("plantilla");
  const doc = new DOMParser().parseFromString(html, "text/html");
  const payload = doc.querySelectorAll("script#portable-data[type='application/json']");
  if (doc.documentElement.hasAttribute("data-portable") || payload.length !== 1 || payload[0].textContent.trim() !== "null" ||
      doc.getElementById("portable-template") || !doc.getElementById("export-empty") || !doc.getElementById("impb") ||
      doc.querySelector("base, iframe, frame, object, embed") ||
      [...doc.querySelectorAll("#cloud-email,#cloud-password,#profile-display-name,#profile-new-password,#profile-confirm-password,#imp")]
        .some(field => field.getAttribute("value") || field.textContent.trim())) throw Error("plantilla");
  if (offline && (doc.querySelector("script[src], link:not([rel=icon]):not([rel=apple-touch-icon])[href], source[src], [srcset], [poster]") ||
      [...doc.querySelectorAll("img[src],link[rel=icon][href],link[rel=apple-touch-icon][href]")].some(img => !/^data:image\/(?:png|jpeg|gif|webp|svg\+xml);base64,/i.test(img.getAttribute(img.matches("img")?"src":"href"))) ||
      doc.querySelector("meta[http-equiv='Content-Security-Policy']")?.content !== PORTABLE_POLICY)) throw Error("recursos");
  return doc;
}
function packageAssetURL(path, templateURL) {
  const url = new URL(path,templateURL);
  const root = new URL(".",templateURL);
  if (url.origin !== root.origin || url.username || url.password || !url.pathname.startsWith(root.pathname)) throw Error("recurso externo");
  return url;
}
async function fetchPortableResource(url) {
  const r = await fetch(url.href, {credentials:"same-origin", cache:"no-store", redirect:"error"});
  if (!r.ok) throw Error("recurso");
  return r;
}
async function buildPristinePortableTemplate() {
  const embedded = document.getElementById("portable-template");
  if (portable) {
    if (!embedded) throw Error("plantilla ausente");
    const clean = JSON.parse(embedded.textContent);
    inspectPortableTemplate(clean,true);
    return clean;
  }
  const templateURL = new URL("./index.html",location.href);
  if (templateURL.origin !== location.origin || !/^https?:$/.test(templateURL.protocol)) throw Error("plantilla");
  const doc = inspectPortableTemplate(await (await fetchPortableResource(templateURL)).text(),false);
  if (!doc.querySelector("script[src]") || !doc.querySelector("link[rel=stylesheet]")) throw Error("plantilla incompleta");
  // The hosted and portable policies are deliberately different. Hosting
  // forbids inline scripts; the offline document requires embedded scripts.
  doc.getElementById("hosted-app-policy")?.remove();
  const csp = doc.createElement("meta");
  csp.httpEquiv = "Content-Security-Policy";csp.content = PORTABLE_POLICY;
  doc.head.prepend(csp);
  await Promise.all([...doc.querySelectorAll("script[src],link[href],img[src]")].map(async el => {
    if (el.matches("link[rel=manifest]")) { el.remove(); return; }
    const src = el.matches("script,img") ? "src" : "href";
    const url = packageAssetURL(el.getAttribute(src),templateURL);
    if (el.matches("script") && /\/(?:supabase-config|service-worker)\.js$/i.test(url.pathname)) { el.remove(); return; }
    if (el.matches("script") || el.matches("link[rel=stylesheet]")) {
      const isScript=el.matches("script");
      if (isScript && el.getAttribute("type") === "module") throw Error("módulo no portable");
      const node=doc.createElement(isScript?"script":"style");
      const code=await (await fetchPortableResource(url)).text();
      if (!isScript && /@import\s|url\(\s*(['"])?(?!data:)[^)]/i.test(code)) throw Error("estilo externo");
      node.textContent=code.replace(isScript?/<\/script/gi:/<\/style/gi, tag=>isScript?"\\x3c"+tag.slice(1):"\\3c "+tag.slice(1));
      el.replaceWith(node);
      return;
    }
    if (!el.matches("img,link[rel=icon],link[rel=apple-touch-icon]")) { el.remove(); return; }
    const blob=await (await fetchPortableResource(url)).blob();
    if (!/^image\/(?:png|jpeg|gif|webp|svg\+xml)$/i.test(blob.type)) throw Error("imagen");
    const bytes=new Uint8Array(await blob.arrayBuffer());let binary="";
    for (let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
    el.setAttribute(src,"data:"+blob.type+";base64,"+btoa(binary));
    // Icons go inlined, and remain the only link elements in the canonical document.
  }));
  const clean="<!doctype html>\n"+doc.documentElement.outerHTML;
  inspectPortableTemplate(clean,true);
  return clean;
}
function safePortableTemplate() {
  if (!portableTemplatePromise) portableTemplatePromise=buildPristinePortableTemplate().catch(error=>{
    portableTemplatePromise=null;throw error;
  });
  return portableTemplatePromise;
}
let portableExporting=false;
async function downloadPortable(includeData) {
  if (portableExporting) return;
  portableExporting=true;
  const generation=activeGeneration;
  try {
    const data=includeData?cleanMotoBackupState(S):null;
    const canonical=await safePortableTemplate();
    if(generation!==activeGeneration)return;
    const doc=inspectPortableTemplate(canonical,true);
    const id=typeof crypto.randomUUID==="function"?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,"0")).join("");
    doc.documentElement.dataset.portable=id;
    const payload=doc.getElementById("portable-data");
    payload.textContent=portableJSON(data);
    payload.after(createExportScript(doc,"portable-template",canonical));
    downloadMotoFile("<!doctype html>\n"+doc.documentElement.outerHTML,"text/html;charset=utf-8",
      "Cuentas-de-moto-"+(includeData?"con-datos-"+iso(new Date()):"sin-datos")+".html");
  } catch (error) {
    msg("No se pudo crear el HTML seguro. Usa el respaldo JSON o vuelve a intentar desde la app en línea.");
  } finally { portableExporting=false; }
}
$("export-full").disabled = false;
$("export-full").onclick = () => downloadPortable(true);
$("export-empty").onclick = () => downloadPortable(false);
