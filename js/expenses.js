/* Expense categories, entry form, breakdown, history, receipts, and edit handlers. Loaded in document order after app.js. */
let editingExpense = null;

function motoGroup(category) {
  if (S.gKinds && Object.hasOwn(S.gKinds, category)) return S.gKinds[category];
  if (category === "Gasolina") return "fuel";
  if (category === "Gastos fijos") return "fixed";
  return MC.includes(category) ? "maintenance" : "other";
}

function maintenanceExpenseCategory() {
  return S.gc.find(category => category === "Mantenimiento" && motoGroup(category) === "maintenance")
    || S.gc.find(category => motoGroup(category) === "maintenance")
    || "Mantenimiento";
}

function expenseRecords(type) {
  return type === "personal" ? S.b.e : S.g;
}

function expenseCategories(type) {
  return type === "personal" ? Object.keys(S.b.cat) : S.gc;
}

function expenseOption(category) {
  return '<option value="' + esc(category) + '">' + esc(category) + '</option>';
}

function updateCategoryBalance() {
  const output = $("category-balance");
  const category = $("gc").value;
  if ($("gt").value !== "personal" || !category) {
    output.hidden = true;
    output.classList.remove("over");
    return;
  }
  const month = ($("gf").value || iso(new Date())).slice(0, 7);
  const budget = Number(S.b.cat[category]) || 0;
  const spent = (S.b.e || []).reduce((total, record) => {
    const isBeingEdited = editingExpense?.type === "personal" && record.id === editingExpense.id;
    return total + (!isBeingEdited && record.c === category && String(record.f || "").slice(0, 7) === month ? Number(record.v) || 0 : 0);
  }, 0);
  output.hidden = false;
  output.classList.toggle("over", budget > 0 && spent > budget);
  output.textContent = budget > 0
    ? (spent > budget ? "Presupuesto excedido por " + cop(spent - budget) : "Disponible en " + category + ": " + cop(budget - spent) + " de " + cop(budget))
    : "Esta categoría no tiene presupuesto mensual asignado.";
}

function refreshExpenseFields(preferred = $("gc").value) {
  const type = $("gt").value;
  const categories = [...expenseCategories(type)];
  if (editingExpense?.type === type) {
    const previous = expenseRecords(type).find(record => record.id === editingExpense.id)?.c;
    if (previous && !categories.includes(previous)) categories.push(previous);
  }
  $("gc").innerHTML = categories.map(expenseOption).join("");
  if (categories.includes(preferred)) $("gc").value = preferred;
  updateCategoryBalance();
}

function renderGC() {
  refreshExpenseFields();
  $("gcl").innerHTML = S.gc.map((name, index) =>
    '<div class="brow category-row"><input value="' + esc(name) + '" aria-label="Categoría ' + esc(name) + '">' +
    '<button type="button" class="x" data-index="' + index + '" data-action="save" data-icon="check">Guardar</button>' +
    '<button type="button" class="x" data-index="' + index + '" data-action="delete" data-icon="trash">Quitar</button></div>'
  ).join("");
}

$("gca").onclick = function() {
  const name = $("gcn").value.trim();
  if (!name || S.gc.includes(name)) return msg("Escribe un nombre de categoría nuevo");
  const before=structuredClone(S);
  S.gc.push(name);
  if(!commitEdit(before))return;
  $("gcn").value = "";
  renderGC();
  renderHist();
  msg("Categoría agregada");
};

$("gcl").onclick = function(event) {
  const button = event.target.closest("button[data-index]");
  if (!button) return;
  const index = Number(button.dataset.index);
  const previous = S.gc[index];
  if (!previous) return;
  const before=structuredClone(S);
  if (button.dataset.action === "delete") {
    S.gc.splice(index, 1);
  } else {
    const name = button.parentElement.querySelector("input").value.trim();
    if (name === previous) return;
    if (!name || S.gc.includes(name) || S.g.some(record => record.c === name && motoGroup(name) !== motoGroup(previous))) {
      return msg("Escribe un nombre nuevo para la categoría");
    }
    S.gKinds = {...S.gKinds, [name]:motoGroup(previous)};
    S.gc[index] = name;
    S.g.forEach(record => { if (record.c === previous) record.c = name; });
  }
  if(!commitEdit(before))return;
  all();
  msg(button.dataset.action === "delete" ? "Categoría quitada. Se conservó el historial." : "Categoría actualizada");
};

function refreshReceiptCaption(){
  $("expense-receipt-caption").textContent=$("expense-receipt").files?.[0]?.name||"Elegir foto";
}
$("expense-receipt").addEventListener("change",refreshReceiptCaption);

function clearExpenseForm() {
  editingExpense = null;
  $("gt").disabled = false;
  ["gv", "expense-note", "expense-receipt"].forEach(id => { $(id).value = ""; }); refreshReceiptCaption(); $("receipt-note").textContent="La foto se comprime y se guarda con el gasto.";
  $("addG").textContent = "Guardar gasto";
  $("cancel-expense").hidden = true;
  refreshExpenseFields();
}

function openExpense(type, record = null) {
  clearExpenseForm();
  $("gt").value = type;
  $("gft").value = type;
  if (record) {
    editingExpense = {type, id:record.id};
    $("gt").disabled = Boolean(record.t || record.m);
    $("gf").value = record.f;
    $("gfm").value = record.f.slice(0,7);
    $("gfc").value = "";
    $("gv").value = cop(record.v);
    $("expense-note").value = record.d || record.n || ""; $("receipt-note").textContent=record.receipt?"Este gasto ya tiene recibo adjunto. Puedes tomar otra foto para reemplazarlo.":"La foto se comprime y se guarda con el gasto.";
    $("addG").textContent = "Guardar cambios";
    $("cancel-expense").hidden = false;
  }
  refreshExpenseFields(record?.c);
  renderHist();
  showTab("gas");
}

function renderExpenseBreakdown(month, historyType, historyCategory, currentMatches) {
  const monthStart = month + "-01";
  const monthEnd = iso(new Date(Number(month.slice(0,4)), Number(month.slice(5,7)), 0));
  const moto = (S.g || []).filter(record => String(record.f || "").slice(0,7) === month);
  const personal = (S.b?.e || []).filter(record => String(record.f || "").slice(0,7) === month);
  const commission = calc([monthStart, monthEnd, Number(monthEnd.slice(8,10))]).com;
  const total = records => records.reduce((sum, record) => sum + (Number(record.v) || 0), 0);
  const motoTotal = total(moto), personalTotal = total(personal), grandTotal = motoTotal + personalTotal + commission;
  const selectedRecords = historyType === "personal" ? personal : moto;
  const selectedSubtotal = total(currentMatches ?? selectedRecords.filter(record => !historyCategory || record.c === historyCategory));
  const categoryDetails = (title, records, amount, type) => {
    if (historyCategory && historyType === type) {records = records.filter(record => record.c === historyCategory);amount=total(records);}
    const totals = Object.create(null);
    records.forEach(record => { const category = record.c || "Sin categoría"; totals[category] = (totals[category] || 0) + (Number(record.v) || 0); });
    const lines = Object.keys(totals).sort((a,b) => totals[b] - totals[a]).map(category => '<div class="kv"><span>'+esc(category)+'</span><b>'+cop(totals[category])+'</b></div>').join("");
    return lines ? '<details><summary data-icon="tag">'+title+' · '+cop(amount)+'</summary>'+lines+'</details>' : "";
  };
  return '<div class="expense-month-breakdown">'+(historyCategory||currentMatches?'<div class="expense-filter-subtotal">Total de los resultados'+(historyCategory?" · "+esc(historyCategory):"")+' <b>'+cop(selectedSubtotal)+'</b></div>':'')+'<div class="expense-month-kpis">'+
    '<div class="expense-month-kpi metric-card"><span>Moto</span><b>'+cop(motoTotal)+'</b></div>'+
    '<div class="expense-month-kpi metric-card"><span>Personal</span><b>'+cop(personalTotal)+'</b></div>'+
    '<div class="expense-month-kpi metric-card"><span>Comisiones</span><b>'+cop(commission)+'</b></div>'+
    '<div class="expense-month-kpi metric-card total"><span>Total gastos</span><b>'+cop(grandTotal)+'</b></div></div>'+
    '<div class="expense-category-groups">'+categoryDetails("Gastos de moto",moto,motoTotal,"moto")+categoryDetails("Gastos personales",personal,personalTotal,"personal")+'</div></div>';
}

function renderHist() {
  const type = $("gft").value;
  const records = expenseRecords(type);
  const month = $("gfm").value || iso(new Date()).slice(0,7);
  const monthly = records.filter(record => record.f.slice(0,7) === month);
  const category = $("gfc").value;
  const query = $("expense-search").value.trim().toLocaleLowerCase("es-CO");
  const amountQuery=/^[\d.$\s]+$/.test(query)?query.replace(/\D/g,""):"";
  const categories = [...new Set([...expenseCategories(type), ...monthly.map(record => record.c)])].filter(Boolean);
  $("gfc").innerHTML = '<option value="">Todas las categorías</option>' + categories.map(expenseOption).join("");
  if (categories.includes(category)) $("gfc").value = category;
  const filtered = monthly.filter(record => (!$("gfc").value || record.c === $("gfc").value) && (!query || [record.c,record.d,record.n,record.v].some(value => String(value ?? "").toLocaleLowerCase("es-CO").includes(query)) || (amountQuery && String(record.v).includes(amountQuery))))
    .sort((a,b) => b.f.localeCompare(a.f) || b.id - a.id);
  $("expense-breakdown").innerHTML=renderExpenseBreakdown(month,type,$("gfc").value,(query||$("gfc").value)?filtered:undefined);
  const today = iso(new Date());
  const week = currentWeek();
  const sum = list => list.reduce((total, record) => total + record.v, 0);
  $("gsum").innerHTML =
    row("Hoy", cop(sum(records.filter(record => record.f === today)))) +
    row("Semana " + week.number, cop(sum(records.filter(record => record.f >= week.start && record.f <= week.end)))) +
    row("Total del filtro", cop(sum(filtered)));
  $("hist").innerHTML = filtered.length ? filtered.map(record => {
    const detail = [dmy(record.f), esc(record.d || record.n || ""), validReceipt(record.receipt)?'<button type="button" class="x receipt-link" data-a="r" data-id="'+Number(record.id)+'" data-icon="camera">Ver recibo</button>':""].filter(Boolean).join(" · ");
    return '<div class="item"><div><div>' + esc(record.c || "Sin categoría") + ' · ' + cop(record.v) +
      '</div><div class="mute">' + detail + '</div></div><span class="expense-actions"><button type="button" class="x" data-icon="edit" data-a="e" data-id="' + record.id +
      '">Editar</button><button type="button" class="x" data-icon="trash" data-a="d" data-id="' + record.id + '">Borrar</button></span></div>';
  }).join("") : '<p class="mute">Sin gastos para este filtro.</p>';
}

function compressReceipt(file){return new Promise(function(resolve,reject){if(!file)return resolve("");var reader=new FileReader();reader.onerror=reject;reader.onload=function(){var image=new Image();image.onerror=reject;image.onload=function(){var scale=Math.min(1,1100/Math.max(image.width,image.height)),canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL("image/jpeg",.68))};image.src=reader.result};reader.readAsDataURL(file)})}
// Linked rows belong to a specific vehicle, not whatever ficha is open today.
function linkedVehicle(record){
  const kind=record.m?"m":record.t?"t":"";
  if(!kind)return null;
  const active={id:S.activeVehicleId,data:S};
  const rest=(S.vehicles||[]).filter(v=>v.id!==active.id).map(v=>({id:v.id,data:v}));
  const matches=[active,...rest].filter(v=>(!record.vehicleId||v.id===record.vehicleId)
    &&Array.isArray(v.data[kind])&&v.data[kind].some(e=>e.id===record.id));
  return matches.length===1?{...matches[0],kind}:null;
}
let savingExpense=false;
$("addG").onclick = async function() {
  if(savingExpense)return;
  const type=$("gt").value,category=$("gc").value,value=parseCOP($("gv").value);
  if(!category)return msg("Selecciona una categoría");
  if(value===null||value<=0)return msg("Escribe un valor en pesos completos; ejemplo: 25.000.");
  const day=$("gf").value||iso(new Date()),note=$("expense-note").value.trim();
  const draft=editingExpense, id=draft?.id??uid(), owner=S;
  const previous=draft&&expenseRecords(draft.type).find(record=>record.id===id);
  if(draft&&!previous)return msg("El gasto ya no está disponible. Cancela la edición.");
  const payment=previous&&draft.type==="personal"?paymentLink(previous):null;
  const paymentMonth=previous&&draft.type==="personal"?(previous.paymentMonth||payment?.month):"";
  if(paymentMonth&&(type!=="personal"||category!==previous.c))return msg("El gasto pertenece a una obligación. Conserva su categoría y tipo, o devuelve el pago a pendientes.");
  if((previous?.m||previous?.t)&&(type!=="moto"||category!==previous.c))return msg("Este gasto está vinculado a un registro de la moto y debe conservar su tipo y categoría.");
  const photo=$("expense-receipt").files?.[0];
  const button=$("addG"),oldText=button.textContent;
  savingExpense=true;button.disabled=true;button.textContent=photo?"Preparando recibo…":"Guardando…";
  try{
    let receipt=previous?.receipt||"";
    if(photo){
      if(photo.size>12*1024*1024||!photo.type.startsWith("image/"))return msg("Selecciona una imagen de máximo 12 MB.");
      try{receipt=await compressReceipt(photo)}catch{return msg("No se pudo leer la foto. Intenta con otra imagen.")}
    }
    if(owner!==S||editingExpense!==draft||(previous&&!expenseRecords(draft.type).includes(previous)))return msg("Cambió la cuenta o la edición. Vuelve a abrir el gasto.");
    const link=previous&&(previous.m||previous.t)?linkedVehicle(previous):null;
    if(previous&&(previous.m||previous.t)&&!link)return msg("No fue posible identificar la moto vinculada. No se cambió el gasto.");
    const before=structuredClone(S),record={id,f:day,c:category,v:value};
    if(receipt)record.receipt=receipt;
    if(type==="personal"){record.n=note;if(paymentMonth)record.paymentMonth=paymentMonth;if(payment){payment.amount=value;payment.paidAt=day}}
    else{
      record.d=note;
      if(previous?.km!=null)record.km=previous.km;
      if(link){
        record[link.kind]=1;record.vehicleId=link.id;
        link.data[link.kind]=link.data[link.kind].map(entry=>entry.id===id?{...entry,f:day,v:value}:entry);
      }
    }
    if(previous){const collection=expenseRecords(draft.type);collection.splice(collection.indexOf(previous),1)}
    expenseRecords(type).push(record);
    if(!commitEdit(before))return;
    if(type==="personal")$("bm").value=day.slice(0,7);
    $("gft").value=type;$("gfm").value=day.slice(0,7);$("gfc").value="";$("expense-search").value="";
    clearExpenseForm();all();msg(previous?"Gasto actualizado":"Gasto guardado");
  }finally{
    savingExpense=false;button.disabled=false;button.textContent=editingExpense?oldText:"Guardar gasto";
  }
};

$("hist").onclick = function(event) {
  const button = event.target.closest("button[data-id]");
  if (!button) return;
  const type = $("gft").value;
  const collection = expenseRecords(type);
  const record = collection.find(item => item.id === Number(button.dataset.id));
  if (!record) return;
  if (button.dataset.a === "r" && validReceipt(record.receipt)) {
    $("receipt-preview").src=record.receipt;
    $("receipt-viewer").showModal();
    return;
  }
  if (button.dataset.a === "e") return openExpense(type, record);
  cdel(button, () => {
    if(savingExpense)return msg("Espera a que termine el guardado.");
    const index=collection.indexOf(record);
    if(index<0||expenseRecords(type)!==collection)return;
    const link=record.m||record.t?linkedVehicle(record):null;
    if((record.m||record.t)&&!link)return msg("No se pudo identificar la moto vinculada. No se borró el gasto.");
    const before=structuredClone(S);
    collection.splice(index,1);
    if(link)link.data[link.kind]=link.data[link.kind].filter(entry=>entry.id!==record.id);
    if(!commitEdit(before))return;
    if(editingExpense?.id===record.id&&editingExpense.type===type)clearExpenseForm();
    all();
    msg(link?"Gasto y registro vinculado borrados":"Gasto borrado");
  },record.m||record.t?"¿Borrar también el registro de la moto?":"¿Borrar gasto?");
};

$("personal-expense").onclick = () => openExpense("personal");
$("bhist").onclick = function(event) {
  const button = event.target.closest("button[data-id]");
  const record = button && S.b.e.find(item => item.id === Number(button.dataset.id));
  if (record) openExpense("personal", record);
};
$("edit-categories").onclick = function(event) {
  event.stopPropagation();
  const personal = $("gt").value === "personal";
  if(personal)showTab("bud");else openSettingsOverlay();
  const categorySection = $(personal ? "personal-categories" : "moto-categories");
  categorySection.open = true;
  categorySection.scrollIntoView({block:"nearest"});
};
$("cancel-expense").onclick = clearExpenseForm;
$("gt").onchange = function() {
  refreshExpenseFields();
  $("gft").value = $("gt").value;
  renderHist();
};

$("gf").value = iso(new Date());
$("gfm").value = $("gf").value.slice(0,7);
$("gc").addEventListener("change", updateCategoryBalance);
$("gf").addEventListener("input", updateCategoryBalance);
$("gf").addEventListener("change", updateCategoryBalance);
$("gft").onchange = $("gfm").onchange = $("gfc").onchange = renderHist;$("expense-search").oninput = renderHist;

$("receipt-viewer").addEventListener("close",()=>{$("receipt-preview").removeAttribute("src")});
