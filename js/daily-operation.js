/* Presentation for the read-only operation ledger and the day's planning scenario. */
let dailyOperationPage=0,dailyOperationPeriod='';
const operationNumber=new Intl.NumberFormat('es-CO',{maximumFractionDigits:1});
const opNum=n=>operationNumber.format(n);
const operationDayFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'});
function operationToday(){
  const p=Object.fromEntries(operationDayFormat.formatToParts(new Date()).map(x=>[x.type,x.value]));
  return p.year+'-'+p.month+'-'+p.day;
}
function operationBreakdown(rows){
  return MotoFinance.operationExpenses(rows,motoGroup);
}
function renderTodayReserve(today, dates, gasKm, reserveKm, customPark){
  const host=$('operation-today');
  if(!dates.includes(today)){
    host.innerHTML='<p class="mute">Guarda una jornada de hoy para calcular cuánto apartar.</p>';return;
  }
  const prior=new Set(dates.filter(f=>f<today));
  const cents=operationBreakdown(S.g.filter(x=>prior.has(x.f))).parking;
  const fromHistory=prior.size&&cents>0?cents/prior.size:null;
  const actual=operationBreakdown(S.g.filter(x=>x.f===today));
  // If parking is paid today and no budget is known, assume no further parking charge unless entered.
  const parking=customPark?parseCOP(customPark):fromHistory??(actual.parking>0?actual.parking:null);
  const parkingNote=customPark?(parking===null?'Revisa el valor de parqueadero.':'Parqueadero: valor que ingresaste abajo.') :
    fromHistory!==null?'Parqueadero: promedio de jornadas anteriores.':
    actual.parking>0?'Parqueadero: solo el pago registrado hoy. Si te falta pagar, escribe abajo el total previsto.':
    'Sin dato de parqueadero. Escribe abajo el valor previsto; pon 0 si no pagas.';
  const o=calc([today,today,1]), available=o.ing-o.com-actual.total;
  const r=MotoFinance.operationDayReserve({km:o.km,gasKm,reserveKm,parking,available,paid:actual});
  const show=n=>n===null?'Sin dato':cop(n);
  const missing=o.km<=0?' Registra los kilómetros de hoy para calcular gasolina y mantenimiento.':
    (r.gas===null||r.maintenance===null?' Revisa gasolina y desgaste por km en Ajustes → Operación → Costos de la moto.':'');
  host.innerHTML='<p class="mute">'+esc(fd(today))+' · '+opNum(o.km)+' km · '+opNum(o.h)+' h · Hora de Bogotá</p>'+
    '<dl class="operation-metrics">'+
    operationMetric('Después de gastos pagados',cop(available))+
    operationMetric('Apartar para gasolina',show(r.gas))+
    operationMetric('Apartar para parqueadero',show(r.park))+
    operationMetric('Apartar para mantenimiento',show(r.maintenance))+
    operationMetric(r.complete?'Total por apartar':'Total por apartar (parcial)',cop(r.total))+
    operationMetric(r.complete?'Te quedarían después de apartar':'Saldo tras lo calculado (parcial)',cop(r.remaining))+
    '</dl><p class="mute">Ya pagaste '+cop(actual.fuel)+' en gasolina, '+cop(actual.parking)+' en parqueadero y '+cop(actual.maintenance)+
    ' en mantenimiento. No se descuentan dos veces. No incluye cuotas personales.</p>'+
    '<p class="mute">'+parkingNote+missing+'</p>';
}
function renderOperationPlan(){
  const today=operationToday(), start=new Date(Date.parse(today+'T00:00:00Z')-29*86400000).toISOString().slice(0,10);
  const dates=[...new Set(S.d.map(x=>x.f).filter(f=>f>=start&&f<=today))];
  const work=new Set(dates);
  const costs=operationBreakdown(S.g.filter(x=>work.has(x.f)));
  const sample=dates.map(f=>calc([f,f,1]));
  const target=parseCOP($('operation-goal').value);
  const customPark=$('operation-parking').value.trim(),customOther=$('operation-other').value.trim();
  // Zero recorded over the sample is not proof of a zero future cost.
  // A typed 0 is an explicit no-cost assumption for the simulation.
  const average=n=>dates.length&&n>0?Math.round(n/dates.length):null;
  const averagePark=average(costs.parking),averageOther=average(costs.other);
  const parking=customPark?parseCOP(customPark):averagePark;
  const other=customOther?parseCOP(customOther):averageOther;
  const gasKm=Number(S.s.kmgal)>0&&Number(S.s.galon)>0?Number(S.s.galon)/Number(S.s.kmgal):null;
  const reserveKm=Number(S.s.mant)>0?Number(S.s.mant):null;
  renderTodayReserve(today,dates,gasKm,reserveKm,customPark);
  $('operation-parking').placeholder=averagePark===null?'Sin dato · 0 si no pagas':moneyField(averagePark);
  $('operation-other').placeholder=averageOther===null?'Sin dato · 0 si no pagas':moneyField(averageOther);
  const o=MotoFinance.planOperation(sample,{target,parking,other,gasKm,reserveKm});
  const hint=[
    dates.length+' '+(dates.length===1?'día trabajado':'días trabajados')+' en los últimos 30 días.',
    gasKm===null?'Gasolina por km sin configurar.':'Gasolina: '+cop(gasKm)+'/km.',
    reserveKm!==null?'Reserva de mantenimiento: '+cop(reserveKm)+'/km.':'Mantenimiento: no tienes una reserva positiva por km configurada.',
    parking===null?'Parqueadero: sin dato.':'Parqueadero: '+cop(parking)+(customPark?' indicado.':' promedio registrado.'),
    other===null?'Otros costos: sin dato.':'Otros costos: '+cop(other)+(customOther?' indicados.':' promedio registrado.')
  ].join(' ');
  $('operation-assumptions').textContent=hint;
  const host=$('operation-estimate');
  const explanation={
    input:'Escribe una meta neta válida y revisa los importes del escenario.',
    fuel:'Completa el precio del galón y el rendimiento en Ajustes → Operación → Costos de la moto.',
    sample:'Registra una jornada con ingresos y kilometraje para estimar cuántos kilómetros necesitas.',
    maintenance:'Configura una reserva de desgaste mayor a cero en Ajustes → Operación → Costos de la moto para estimar la ganancia después del mantenimiento.',
    parking:'Indica un valor válido de parqueadero por día arriba; escribe 0 si no pagas. Sin ese dato no se calcula la meta.',
    other:'Indica un valor válido de otros costos por día; escribe 0 si no tienes ninguno. Sin ese dato no se calcula la meta.',
    margin:'Con este rendimiento histórico, el ingreso por km no cubre gasolina y reserva; no hay una meta viable con estos datos.'
  };
  if(!o.ok){host.innerHTML='<p class="mute">'+explanation[o.reason]+'</p>';return;}
  const hours=o.hours===null?'Sin horas suficientes':opNum(o.hours)+' h';
  host.innerHTML='<dl class="operation-metrics" aria-label="Estimación del día">'+
    operationMetric('Por producir en bruto',cop(o.gross))+
    operationMetric('Recorrido estimado',opNum(o.km)+' km')+
    operationMetric('Tiempo al mismo ritmo',hours)+
    operationMetric('Gasolina estimada',cop(o.fuel))+
    operationMetric('Reserva de mantenimiento',cop(o.reserve))+
    operationMetric('Comisiones estimadas',cop(o.commission))+'</dl>'+
    '<p class="mute">Incluye '+cop(parking)+' de parqueadero y '+cop(other)+' de otros costos. Usa '+o.sample+
    ' '+(o.sample===1?'día con ingresos y km':'días con ingresos y km')+
    ' y el rendimiento observado; las tarifas, el tráfico y los pagos pueden cambiar. No vuelve a descontar el mantenimiento pagado: aquí se usa la reserva.</p>';
}
function operationMetric(label,value){
  return '<div class="operation-metric"><dt>'+label+'</dt><dd>'+value+'</dd></div>';
}
function renderDailyOperation(period,total){
  const signature=period.slice(0,2).join('/');
  if(signature!==dailyOperationPeriod){dailyOperationPeriod=signature;dailyOperationPage=0;}
  const inRange=x=>x.f>=period[0]&&x.f<=period[1];
  const worked=new Set(S.d.filter(inRange).map(x=>x.f));
  const expensesByDay=new Map();
  for(const x of S.g)if(inRange(x)){
    if(!expensesByDay.has(x.f))expensesByDay.set(x.f,[]);
    expensesByDay.get(x.f).push(x);
  }
  const costs=operationBreakdown([...expensesByDay.values()].flat());
  const days=worked.size, average=n=>days?cop(n/days):'—';
  const remaining=total.ing-total.com-costs.total;
  $('operation-summary').innerHTML=operationMetric('Días trabajados',days)+
    operationMetric('Kilómetros',opNum(total.km)+' km')+operationMetric('Horas',opNum(total.h)+' h')+
    operationMetric('Gasolina pagada ÷ días',average(costs.fuel))+
    operationMetric('Parqueadero pagado ÷ días',average(costs.parking))+
    operationMetric('Mantenimiento pagado ÷ días',average(costs.maintenance))+
    operationMetric('Otros costos pagados ÷ días',average(costs.other))+
    operationMetric('Libre después de gastos registrados',cop(remaining));
  const dates=[...new Set([...worked,...expensesByDay.keys()])].sort().reverse(), pageSize=14;
  dailyOperationPage=Math.min(dailyOperationPage,Math.max(0,Math.ceil(dates.length/pageSize)-1));
  const visible=dates.slice(dailyOperationPage*pageSize,(dailyOperationPage+1)*pageSize);
  const row=(name,x)=>[name,cop(x)].map(esc);
  $('operation-ledger').innerHTML=visible.length?visible.map(f=>{
    const o=worked.has(f)?calc([f,f,1]):{ing:0,com:0,km:0,h:0};
    const c=operationBreakdown(expensesByDay.get(f)||[]);
    const fields=[
      row('Ingreso bruto',o.ing),row('Comisiones',o.com),row('Gasolina',c.fuel),row('Parqueadero',c.parking),
      row('Mantenimiento',c.maintenance),row('Otros costos',c.other)
    ];
    return '<details class="operation-day"><summary><span>'+esc(fd(f))+
      '<small>'+(worked.has(f)?opNum(o.km)+' km · '+opNum(o.h)+' h':'Sin jornada registrada')+
      '</small></span><strong>'+cop(o.ing-o.com-c.total)+' libre</strong></summary><dl class="operation-metrics">'+
      fields.map(([label,value])=>operationMetric(label,value)).join('')+'</dl></details>';
  }).join(''):'<p class="mute">No hay jornadas ni gastos de operación en el período.</p>';
  $('operation-pager').hidden=dates.length<=pageSize;
  $('operation-prev').disabled=dailyOperationPage===0;
  $('operation-next').disabled=(dailyOperationPage+1)*pageSize>=dates.length;
  $('operation-position').textContent=visible.length?(dailyOperationPage*pageSize+1)+'–'+(dailyOperationPage*pageSize+visible.length)+' de '+dates.length:'';
  $('operation-prev').onclick=()=>{dailyOperationPage--;renderDailyOperation(period,total);};
  $('operation-next').onclick=()=>{dailyOperationPage++;renderDailyOperation(period,total);};
  for(const id of ['operation-goal','operation-parking','operation-other'])$(id).oninput=renderOperationPlan;
  renderOperationPlan();
}
