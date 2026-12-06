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
    '<button type="button" class="x" data-index="' + index + '" data-action="save">Guardar</button>' +
    '<button type="button" class="x" data-index="' + index + '" data-action="delete">Quitar</button></div>'
  ).join("");
}

$("gca").onclick = function() {
  const name = $("gcn").value.trim();
  if (!name || S.gc.includes(name)) return msg("Escribe un nombre de categoría nuevo");
  S.gc.push(name);
  $("gcn").value = "";
  save();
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
  save();
  all();
  msg(button.dataset.action === "delete" ? "Categoría quitada. Se conservó el historial." : "Categoría actualizada");
};

function clearExpenseForm() {
  editingExpense = null;
  $("gt").disabled = false;
  ["gv", "expense-note", "expense-receipt"].forEach(id => { $(id).value = ""; }); $("receipt-note").textContent="La foto se comprime y se guarda con el gasto.";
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

function renderExpenseBreakdown(month, historyType, historyCategory) {
  const monthStart = month + "-01";
  const monthEnd = iso(new Date(Number(month.slice(0,4)), Number(month.slice(5,7)), 0));
  const moto = (S.g || []).filter(record => String(record.f || "").slice(0,7) === month);
  const personal = (S.b?.e || []).filter(record => String(record.f || "").slice(0,7) === month);
  const commission = calc([monthStart, monthEnd, Number(monthEnd.slice(8,10))]).com;
  const total = records => records.reduce((sum, record) => sum + (Number(record.v) || 0), 0);
  const motoTotal = total(moto), personalTotal = total(personal), grandTotal = motoTotal + personalTotal + commission;
  const selectedRecords = historyType === "personal" ? personal : moto;
  const selectedSubtotal = historyCategory ? total(selectedRecords.filter(record => record.c === historyCategory)) : 0;
  const categoryDetails = (title, records, amount, type) => {
    if (historyCategory && historyType === type) records = records.filter(record => record.c === historyCategory);
    const totals = Object.create(null);
    records.forEach(record => { const category = record.c || "Sin categoría"; totals[category] = (totals[category] || 0) + (Number(record.v) || 0); });
    const lines = Object.keys(totals).sort((a,b) => totals[b] - totals[a]).map(category => '<div class="kv"><span>'+esc(category)+'</span><b>'+cop(totals[category])+'</b></div>').join("");
    return lines ? '<details><summary>'+title+' · '+cop(amount)+'</summary>'+lines+'</details>' : "";
  };
  return '<div class="expense-month-breakdown">'+(historyCategory?'<div class="expense-filter-subtotal">Subtotal filtrado · '+esc(historyCategory)+' <b>'+cop(selectedSubtotal)+'</b></div>':'')+'<div class="expense-month-kpis">'+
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
  const categories = [...new Set([...expenseCategories(type), ...monthly.map(record => record.c)])].filter(Boolean);
  $("gfc").innerHTML = '<option value="">Todas las categorías</option>' + categories.map(expenseOption).join("");
  if (categories.includes(category)) $("gfc").value = category;
  $("expense-breakdown").innerHTML = renderExpenseBreakdown(month,type,$("gfc").value);
  const filtered = monthly.filter(record => (!$("gfc").value || record.c === $("gfc").value) && (!query || [record.c,record.d,record.n,record.v].some(value => String(value ?? "").toLocaleLowerCase("es-CO").includes(query))))
    .sort((a,b) => b.f.localeCompare(a.f) || b.id - a.id);
  const today = iso(new Date());
  const week = currentWeek();
  const sum = list => list.reduce((total, record) => total + record.v, 0);
  $("gsum").innerHTML =
    row("Hoy", cop(sum(records.filter(record => record.f === today)))) +
    row("Semana " + week.number, cop(sum(records.filter(record => record.f >= week.start && record.f <= week.end)))) +
    row("Total del filtro", cop(sum(filtered)));
  $("hist").innerHTML = filtered.length ? filtered.map(record => {
    const detail = [dmy(record.f), esc(record.d || record.n || ""), record.receipt?'<a href="'+record.receipt+'" target="_blank" rel="noopener">Ver recibo</a>':""].filter(Boolean).join(" · ");
    return '<div class="item"><div><div>' + esc(record.c || "Sin categoría") + ' · ' + cop(record.v) +
      '</div><div class="mute">' + detail + '</div></div><span class="expense-actions"><button type="button" class="x" data-a="e" data-id="' + record.id +
      '">Editar</button><button type="button" class="x" data-a="d" data-id="' + record.id + '">Borrar</button></span></div>';
  }).join("") : '<p class="mute">Sin gastos para este filtro.</p>';
}

function compressReceipt(file){return new Promise(function(resolve,reject){if(!file)return resolve("");var reader=new FileReader();reader.onerror=reject;reader.onload=function(){var image=new Image();image.onerror=reject;image.onload=function(){var scale=Math.min(1,1100/Math.max(image.width,image.height)),canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL("image/jpeg",.68))};image.src=reader.result};reader.readAsDataURL(file)})}
$("addG").onclick = async function() {
  const type = $("gt").value;
  const category = $("gc").value;
  const value = money($("gv").value);
  if (!category) return msg("Agrega o selecciona una categoría");
  if (!value) return msg("Escribe el valor");
  const day = $("gf").value || iso(new Date());
  const id = editingExpense?.id ?? uid();
  const previous = editingExpense && expenseRecords(editingExpense.type).find(record => record.id === id);
  if (editingExpense && !previous) return msg("El gasto ya no está disponible. Cancela la edición.");
  let receipt=previous?.receipt||"";const photo=$("expense-receipt").files?.[0];if(photo){try{receipt=await compressReceipt(photo)}catch{return msg("No se pudo leer la foto. Intenta con otra imagen.")}}
  const record = {id, f:day, c:category, v:value};
  if(receipt)record.receipt=receipt;
  const note = $("expense-note").value.trim();
  if (type === "personal") {
    record.n = note;
    $("bm").value = day.slice(0,7);
  } else {
    record.d = note;
    if (previous?.km != null) record.km = previous.km;
    if (previous?.m || previous?.t) {
      const flag = previous.m ? "m" : "t";
      record[flag] = 1;
      S[flag] = S[flag].map(entry => entry.id === id ? {...entry, f:day, v:value} : entry);
    }
  }
  if (previous) {
    const collection = expenseRecords(editingExpense.type);
    collection.splice(collection.indexOf(previous), 1);
  }
  expenseRecords(type).push(record);
  $("gft").value = type;
  $("gfm").value = day.slice(0,7);
  $("gfc").value = "";
  $("expense-search").value = "";
  clearExpenseForm();
  save();
  all();
  msg(previous ? "Gasto actualizado" : "Gasto guardado");
};

$("hist").onclick = function(event) {
  const button = event.target.closest("button[data-id]");
  if (!button) return;
  const type = $("gft").value;
  const collection = expenseRecords(type);
  const record = collection.find(item => item.id === Number(button.dataset.id));
  if (!record) return;
  if (button.dataset.a === "e") return openExpense(type, record);
  cdel(button, () => {
    const index = collection.indexOf(record);
    if (index < 0) return;
    collection.splice(index,1);
    if (record.t) S.t = S.t.filter(entry => entry.id !== record.id);
    if (record.m) S.m = S.m.filter(entry => entry.id !== record.id);
    if (editingExpense?.id === record.id && editingExpense.type === type) clearExpenseForm();
    save();
    all();
    msg("Gasto borrado");
  });
};

$("personal-expense").onclick = () => openExpense("personal");
$("bhist").onclick = function(event) {
  const button = event.target.closest("button[data-id]");
  const record = button && S.b.e.find(item => item.id === Number(button.dataset.id));
  if (record) openExpense("personal", record);
};
$("edit-categories").onclick = function() {
  const personal = $("gt").value === "personal";
  showTab(personal ? "bud" : "set");
  const categorySection = $(personal ? "personal-categories" : "moto-categories");
  categorySection.open = true;
  categorySection.scrollIntoView({block:"start"});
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
