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
function renderOperationPlan(){
  const today=operationToday(), start=new Date(Date.parse(today+'T00:00:00Z')-29*86400000).toISOString().slice(0,10);
  const dates=[...new Set(S.d.map(x=>x.f).filter(f=>f>=start&&f<=today))];
  const work=new Set(dates);
  const costs=operationBreakdown(S.g.filter(x=>work.has(x.f)));
  const sample=dates.map(f=>calc([f,f,1]));
  const target=parseCOP($('operation-goal').value);
  const customPark=$('operation-parking').value.trim(),customOther=$('operation-other').value.trim();
  const parking=customPark?parseCOP(customPark):Math.round(dates.length?costs.parking/dates.length:0);
  const other=customOther?parseCOP(customOther):Math.round(dates.length?costs.other/dates.length:0);
  const gasKm=Number(S.s.kmgal)>0&&Number(S.s.galon)>0?Number(S.s.galon)/Number(S.s.kmgal):null;
  const reserveKm=Math.max(0,Number(S.s.mant)||0);
  $('operation-parking').placeholder=moneyField(Math.round(dates.length?costs.parking/dates.length:0));
  $('operation-other').placeholder=moneyField(Math.round(dates.length?costs.other/dates.length:0));
  const o=MotoFinance.planOperation(sample,{target,parking,other,gasKm,reserveKm});
  const hint=[
    dates.length+' '+(dates.length===1?'día trabajado':'días trabajados')+' en los últimos 30 días.',
    gasKm===null?'Gasolina por km sin configurar.':'Gasolina: '+cop(gasKm)+'/km.',
    reserveKm>0?'Reserva de mantenimiento: '+cop(reserveKm)+'/km.':'Mantenimiento: no tienes una reserva por km configurada.'
  ].join(' ');
  $('operation-assumptions').textContent=hint;
  const host=$('operation-estimate');
  const explanation={
    input:'Escribe una meta neta válida y revisa los importes del escenario.',
    fuel:'Completa el precio del galón y el rendimiento en Ajustes → Operación → Costos de la moto.',
    sample:'Registra una jornada con ingresos y kilometraje para estimar cuántos kilómetros necesitas.',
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
