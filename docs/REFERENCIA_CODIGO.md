# Referencia completa del código

Este catálogo acompaña al código. Las líneas pueden cambiar entre versiones; usa la búsqueda del editor (Ctrl/Cmd+F) con el ID, nombre de función o atributo indicado. Los controles generados dinámicamente se documentan por su plantilla y atributo de acción.

## Arquitectura y orden de carga

| Archivo | Qué contiene |
| --- | --- |
| `index.html` | Estructura semántica de las pantallas, etiquetas, formularios, botones, navegación y puntos donde se insertan las vistas dinámicas. |
| `styles.css` | Todas las reglas visuales y responsive, incluidas antes las reglas que estaban repartidas en diez bloques `<style>`. El orden de los bloques se conserva para mantener la cascada. |
| `js/finance.js` | Cálculos de jornada, caja, comisiones, metas y reservas. Recibe el estado y sus dependencias como parámetros. |
| `app.js` | Estado, adaptadores de cálculos, renderizadores, datos de moto y eventos principales/delegados. |
| `js/wallets.js` | Selector de cuenta, registro de saldos y saldo inicial. |
| `js/expenses.js` | Formularios de gastos, categorías, filtros, recibos, desglose e historial. |
| `js/date-ui.js` | Inicializa etiquetas de días de semana en los controles de fecha. |
| `js/cloud.js` | Perfil, inicio/creación de sesión, recuperación de contraseña, sincronización, exportación y avatar. |
| `js/bootstrap.js` | Actualiza el año visible del copyright cuando existe el elemento `#copyright-year`. |
| `js/service-worker.js` | Registra el trabajador de servicio para la versión web/PWA. |
| `sw.js` | Versiona caché offline; precarga HTML, CSS y módulos JS en instalaciones web y móviles. |
| `supabase-config.js`, `supabase-schema.sql` | Configuración pública del servicio y tablas/reglas de acceso de sincronización. |

Los scripts se cargan al final del HTML en este orden: `bootstrap.js`, configuración Supabase, `portable-data` (JSON), `finance.js`, `app.js`, `wallets.js`, `expenses.js`, `date-ui.js`, `cloud.js` y `service-worker.js`. Conserva el orden porque los módulos posteriores utilizan estado y utilidades declarados antes. `portable-data` es JSON, no código ejecutable; permanece dentro del HTML para que las exportaciones portátiles puedan inyectar datos.

## Cálculos financieros (v87)

`js/finance.js` no lee el DOM, almacenamiento local ni Supabase. La web y el HTML exportado cargan el mismo script clásico; Node exporta la misma API para pruebas directas sin navegador.

| API | Entradas y responsabilidad |
| --- | --- |
| `calculatePeriod(state, range, options)` | Datos de ingresos, gastos y ajustes; rango inclusivo. Opciones: fechas permitidas (`dates`), clasificación de gastos (`expenseGroup`) y valor anual por obligación de la moto activa (`obligationValue`). Devuelve neto, caja y componentes de reserva separados. |
| `calculateOpeningBalance(balances, month, formatDate, periodCashMovement)` | Usa el saldo explícito del mes o arrastra los movimientos hasta el fin del mes anterior. El adaptador proporciona el formateador civil y el cálculo de movimientos del periodo. |
| `calculateDailyGoal(state, apps, stats)` | Calcula metas y comisión estimada a partir de ajustes, apps y totales del periodo. |
| `journeyCommissionChoice`, `savedJourneyCommissionRule`, `commissionUnderRule` | Aplican la comisión histórica guardada al corregir ingresos. Si falta la regla, la interfaz sigue pidiendo el importe en los casos correspondientes. |
| `reserveBreakdown(stats)` | Combina gasolina, desgaste y obligaciones estimadas; no las descuenta del movimiento de caja. |

`calc()`, `openingBalance()` y `dailyGoalProjection()` siguen siendo los adaptadores de `app.js`. Para probar: `node --test tests/finance-unit.cjs`. `tests/browser.cjs` abre las dos exportaciones HTML sin red y `tests/offline.cjs` comprueba que el nuevo módulo está precargado.

## Convenciones de selectores y acciones

- `$("id")` en JavaScript es un atajo de `document.getElementById(id)`. El catálogo siguiente enumera cada ID estático del HTML y la etiqueta disponible para reconocer su función.
- `data-go="..."` identifica una navegación; el manejador delegado de `app.js` llama a `showTab()` y resuelve los accesos superiores con su retorno correspondiente.
- `data-scroll-to="id"` desplaza suavemente hasta un panel existente.
- `data-payment-name` y `data-payment-month` identifican el pago/categoría y mes que actualiza el historial; `data-period` identifica una semana de pagos.
- `data-p`, `data-i`, `data-k`, `data-f` y atributos `data-*` similares guardan contexto de filtros o registros en controles generados. El evento delegado lee esos valores para editar/borrar la fila correcta.
- Clases CSS con `is-`, `active`, `on`, `open`, `disabled`, `overdue`, `paid` y `pending` representan estado de interfaz. Las variables de color (`--bg`, `--card`, `--ink`, `--mute`, `--line`, `--acc`, `--pos`, `--neg`) se declaran en `styles.css`; los nombres legibles que aparecen junto al color dan significado accesible.

### Atributos `data-*` usados como selectores

| Selector | Función |
| --- | --- |
| `[data-go]` | Indica la pantalla destino de un botón de navegación. |
| `[data-scroll-to]` | Indica el ID al que se desplaza la página. |
| `[data-payment-name]`, `[data-payment-month]` | Identifican categoría y mes del pago que cambia de estado. |
| `[data-period]` | Identifica la semana seleccionada en el plan de pagos. |
| `[data-p]`, `[data-t]`, `[data-f]` | Guardan el período, tipo o fecha usados por filtros. |
| `[data-a]` | Identifica una aplicación o acción de una fila dinámica. |
| `[data-i]`, `[data-index]`, `[data-id]` | Ubican la fila o el registro que modifica un botón generado. |
| `[data-edit]`, `[data-remove]`, `[data-action]` | Declaran la acción de edición, borrado u operación del control. |
| `[data-k]`, `[data-part]`, `[data-note]` | Identifican categoría, repuesto o nota del registro contextual. |
| `[data-fit]` | Marca importes que deben ajustarse al ancho disponible. |
| `[data-pesos]` | Marca campos de dinero que reciben formato en pesos colombianos. |
| `[data-portable]` | Marca la copia HTML exportada como una instancia portátil con almacenamiento propio. |

## Catálogo de IDs/selectores del HTML

La columna **Identificación** es la etiqueta visible, `aria-label`, título o marcador de campo que permite ubicar el selector. Cuando está vacía, se muestra el nombre técnico del ID; consulta la pantalla indicada para el contexto.

| ID / selector | Pantalla | Elemento | Identificación en pantalla |
| --- | --- | --- | --- |
| `#cst` | Estructura global | `p` | cst |
| `#today` | Estructura global | `small` | today |
| `#profile-menu` | Estructura global | `details` | profile menu |
| `#profile-trigger` | Estructura global | `summary` | Abrir perfil |
| `#profile-avatar-badge` | Estructura global | `img` | profile avatar badge |
| `#cloud-config-warning` | Estructura global | `p` | cloud config warning |
| `#cloud-auth-form` | Estructura global | `form` | cloud auth form |
| `#cloud-signed-out` | Estructura global | `div` | cloud signed out |
| `#cloud-email` | Estructura global | `input` | tu@correo.com |
| `#cloud-password` | Estructura global | `input` | Contraseña |
| `#cloud-login` | Estructura global | `button` | cloud login |
| `#cloud-signup` | Estructura global | `button` | cloud signup |
| `#cloud-forgot` | Estructura global | `button` | cloud forgot |
| `#cloud-signed-in` | Estructura global | `div` | cloud signed in |
| `#profile-avatar-preview` | Estructura global | `img` | profile avatar preview |
| `#profile-avatar-fallback` | Estructura global | `svg` | profile avatar fallback |
| `#profile-name-label` | Estructura global | `h2` | profile name label |
| `#cloud-user` | Estructura global | `p` | cloud user |
| `#profile-display-name` | Estructura global | `input` | Tu nombre |
| `#profile-save-name` | Estructura global | `button` | profile save name |
| `#profile-avatar-input` | Estructura global | `input` | Foto de perfil |
| `#profile-remove-avatar` | Estructura global | `button` | profile remove avatar |
| `#profile-password-form` | Estructura global | `form` | profile password form |
| `#profile-new-password` | Estructura global | `input` | Mínimo 8 caracteres |
| `#profile-confirm-password` | Estructura global | `input` | Confirma la contraseña |
| `#cloud-logout` | Estructura global | `button` | cloud logout |
| `#cloud-auth-msg` | Estructura global | `p` | cloud auth msg |
| `#cloud-recovery-open` | Estructura global | `button` | cloud recovery open |
| `#settings-toggle` | Estructura global | `button` | Ajustes |
| `#ttl` | Estructura global | `h1` | ttl |
| `#t-ini` | Estructura global | `section` | t ini |
| `#ichips` | Inicio | `div` | ichips |
| `#icus` | Inicio | `div` | icus |
| `#ic1` | Inicio | `input` | Desde |
| `#ic2` | Inicio | `input` | Hasta |
| `#blocks` | Inicio | `pattern` | blocks |
| `#balance-before` | Inicio | `strong` | balance before |
| `#balance-today` | Inicio | `strong` | balance today |
| `#in` | Inicio | `strong` | in |
| `#home-goal-progress` | Inicio | `div` | home goal progress |
| `#home-activity-heading` | Inicio | `div` | home activity heading |
| `#home-activity-label` | Inicio | `h2` | home activity label |
| `#home-activity-date` | Inicio | `time` | home activity date |
| `#imini` | Inicio | `div` | imini |
| `#home-journey` | Inicio | `article` | home journey |
| `#operating-summary` | Inicio | `div` | operating summary |
| `#wallet-card` | Inicio | `div` | wallet card |
| `#wallet-summary` | Inicio | `div` | wallet summary |
| `#wallet-list` | Inicio | `div` | wallet list |
| `#opening-editor` | Inicio | `details` | opening editor |
| `#opening-form` | Inicio | `form` | opening form |
| `#opening-month` | Inicio | `input` | Mes de apertura |
| `#opening-amount` | Inicio | `input` | $0 |
| `#opening-origin` | Inicio | `small` | opening origin |
| `#opening-auto` | Inicio | `button` | opening auto |
| `#wallet-editor` | Inicio | `details` | wallet editor |
| `#wallet-form` | Inicio | `form` | wallet form |
| `#wallet-source` | Inicio | `select` | Dónde tienes el dinero |
| `#wallet-custom` | Inicio | `div` | wallet custom |
| `#wallet-name` | Inicio | `input` | Nombre del banco, billetera o app |
| `#wallet-amount` | Inicio | `input` | $12.000.000 |
| `#imeta` | Inicio | `div` | imeta |
| `#payment-plan-card` | Inicio | `section` | payment plan card |
| `#payment-plan-heading` | Inicio | `h2` | payment plan heading |
| `#payment-periods` | Inicio | `div` | Seleccionar semana de pagos |
| `#payment-plan-range` | Inicio | `p` | payment plan range |
| `#payment-plan-list` | Inicio | `div` | payment plan list |
| `#payment-history` | Inicio | `details` | payment history |
| `#payment-history-count` | Inicio | `small` | payment history count |
| `#payment-history-filter` | Inicio | `select` | Filtrar pagos |
| `#payment-history-summary` | Inicio | `p` | payment history summary |
| `#payment-history-list` | Inicio | `div` | payment history list |
| `#payment-plan-settings` | Inicio | `button` | payment plan settings |
| `#icmp` | Inicio | `div` | icmp |
| `#weekly-trend-range` | Inicio | `p` | weekly trend range |
| `#home-week-trend` | Inicio | `div` | home week trend |
| `#iapp` | Inicio | `div` | iapp |
| `#ialert` | Inicio | `div` | ialert |
| `#icash` | Inicio | `div` | icash |
| `#t-mot` | Inicio | `section` | t mot |
| `#vehicle-select` | Mi moto | `select` | Vehículo activo |
| `#add-vehicle` | Mi moto | `button` | add vehicle |
| `#mp` | Mi moto | `input` | Placa |
| `#ma` | Mi moto | `input` | Año modelo |
| `#mbrand` | Mi moto | `input` | Ej. Suzuki |
| `#mline` | Mi moto | `input` | Ej. Gixxer 150 |
| `#mcc` | Mi moto | `input` | Ej. 155 |
| `#mreg` | Mi moto | `input` | Fecha de matrícula |
| `#mdept` | Mi moto | `select` | Departamento de matrícula |
| `#mk` | Mi moto | `input` | Km actual |
| `#mc` | Mi moto | `input` | Color |
| `#mval` | Mi moto | `input` | Solo si paga impuesto vehicular |
| `#mrate` | Mi moto | `input` | Tarifa de impuesto (%) según Hacienda |
| `#mfs` | Mi moto | `button` | mfs |
| `#vehicle-data-note` | Mi moto | `p` | vehicle data note |
| `#obl` | Mi moto | `div` | obl |
| `#obt` | Mi moto | `div` | obt |
| `#ob-help` | Mi moto | `div` | ob help |
| `#edit-ob` | Mi moto | `button` | edit ob |
| `#ob-editor` | Mi moto | `div` | ob editor |
| `#obn` | Mi moto | `select` | Obligación |
| `#obv` | Mi moto | `input` | Fecha de vencimiento (confirma en RUNT o en tu póliza) |
| `#obb` | Mi moto | `input` | Valor de referencia o cotizado (COP) |
| `#obs` | Mi moto | `button` | obs |
| `#ob-remind` | Mi moto | `select` | Recordatorio en Inicio |
| `#ob-history` | Mi moto | `div` | ob history |
| `#mcmp` | Mi moto | `select` | Componente |
| `#mf` | Mi moto | `input` | Fecha |
| `#mkm` | Mi moto | `input` | Kilometraje al hacer el mantenimiento |
| `#mv` | Mi moto | `input` | Valor total (COP) |
| `#mint` | Mi moto | `input` | Según su manual o su mecánico |
| `#mmes` | Mi moto | `input` | Cada cuántos meses (opcional) |
| `#mpag` | Mi moto | `input` | mpag |
| `#mn` | Mi moto | `input` | Nota (repuesto, mano de obra) |
| `#addM` | Mi moto | `button` | addM |
| `#parts-list` | Mi moto | `div` | parts list |
| `#pcc` | Mi moto | `select` | Componente |
| `#pdesc` | Mi moto | `textarea` | Marca, referencia o especificación |
| `#pr1` | Mi moto | `input` | Repuesto mín. |
| `#pr2` | Mi moto | `input` | Repuesto máx. |
| `#pl1` | Mi moto | `input` | Mano de obra mín. |
| `#pl2` | Mi moto | `input` | Mano de obra máx. |
| `#addP` | Mi moto | `button` | addP |
| `#mcn` | Mi moto | `input` | Nuevo componente |
| `#mca` | Mi moto | `button` | mca |
| `#mnext` | Mi moto | `div` | mnext |
| `#mhist` | Mi moto | `div` | mhist |
| `#t-reg` | Mi moto | `section` | t reg |
| `#f` | Ingresos / jornadas | `input` | Fecha |
| `#approws` | Ingresos / jornadas | `div` | approws |
| `#km` | Ingresos / jornadas | `input` | 45 |
| `#h` | Ingresos / jornadas | `input` | 4,5 |
| `#day-value` | Ingresos / jornadas | `output` | Valor total |
| `#addD` | Ingresos / jornadas | `button` | addD |
| `#journey-save-note` | Ingresos / jornadas | `small` | journey save note |
| `#journey-from` | Ingresos / jornadas | `input` | Desde |
| `#journey-to` | Ingresos / jornadas | `input` | Hasta |
| `#journey-clear` | Ingresos / jornadas | `button` | journey clear |
| `#histI` | Ingresos / jornadas | `div` | histI |
| `#t-gas` | Ingresos / jornadas | `section` | t gas |
| `#gt` | Gastos | `select` | Tipo de gasto |
| `#gf` | Gastos | `input` | Fecha |
| `#gc` | Gastos | `select` | Categoría |
| `#edit-categories` | Gastos | `button` | Editar categorías |
| `#category-balance` | Gastos | `p` | category balance |
| `#gv` | Gastos | `input` | $25.000 |
| `#expense-note` | Gastos | `input` | Observación (opcional) |
| `#expense-receipt` | Gastos | `input` | Foto del recibo (opcional) |
| `#receipt-note` | Gastos | `small` | receipt note |
| `#addG` | Gastos | `button` | addG |
| `#cancel-expense` | Gastos | `button` | cancel expense |
| `#gft` | Gastos | `select` | Tipo de gasto en historial |
| `#gfm` | Gastos | `input` | Mes |
| `#gfc` | Gastos | `select` | Categoría |
| `#expense-search` | Gastos | `input` | Escribe para filtrar los movimientos |
| `#expense-breakdown` | Gastos | `div` | expense breakdown |
| `#gsum` | Gastos | `div` | gsum |
| `#hist` | Gastos | `div` | hist |
| `#t-res` | Gastos | `section` | t res |
| `#chips` | Finanzas | `div` | chips |
| `#fcus` | Finanzas | `div` | fcus |
| `#fc1` | Finanzas | `input` | Desde |
| `#fc2` | Finanzas | `input` | Hasta |
| `#kv` | Finanzas | `div` | kv |
| `#fnota` | Finanzas | `div` | fnota |
| `#frent` | Finanzas | `div` | frent |
| `#weekday-profit` | Finanzas | `div` | weekday profit |
| `#fcat` | Finanzas | `div` | fcat |
| `#ievo` | Finanzas | `div` | ievo |
| `#apps` | Finanzas | `div` | apps |
| `#t-bud` | Finanzas | `section` | t bud |
| `#bm` | Presupuesto | `input` | Mes del presupuesto |
| `#personal-expense` | Presupuesto | `button` | personal expense |
| `#bbal` | Presupuesto | `div` | bbal |
| `#configure-budget` | Presupuesto | `button` | configure budget |
| `#bdon` | Presupuesto | `div` | bdon |
| `#bbars` | Presupuesto | `div` | bbars |
| `#bhist` | Presupuesto | `div` | bhist |
| `#personal-categories` | Presupuesto | `details` | personal categories |
| `#bcat` | Presupuesto | `div` | bcat |
| `#bnew` | Presupuesto | `input` | Nueva categoría de presupuesto |
| `#badd` | Presupuesto | `button` | badd |
| `#saveB` | Presupuesto | `button` | saveB |
| `#t-set` | Presupuesto | `section` | t set |
| `#cloud-recovery-dialog` | Ajustes | `dialog` | cloud recovery dialog |
| `#cloud-recovery-form` | Ajustes | `form` | cloud recovery form |
| `#cloud-recovery-title` | Ajustes | `h2` | cloud recovery title |
| `#cloud-new-password` | Ajustes | `input` | Nueva contraseña |
| `#cloud-confirm-password` | Ajustes | `input` | Confirma la contraseña |
| `#cloud-recovery-msg` | Ajustes | `p` | cloud recovery msg |
| `#cloud-save-password` | Ajustes | `button` | cloud save password |
| `#cloud-recovery-later` | Ajustes | `button` | cloud recovery later |
| `#sg` | Ajustes | `input` | Precio del galón (COP) |
| `#sk` | Ajustes | `input` | Km por galón (referencia de ciudad) |
| `#sm` | Ajustes | `input` | Desgaste por km: aceite, llantas, kit de arrastre, frenos (COP) |
| `#sf` | Ajustes | `input` | Gastos fijos del mes: SOAT, tecno, seguro, cuota, datos (COP) |
| `#sd` | Ajustes | `input` | Días que trabaja al mes |
| `#smeta` | Ajustes | `input` | Meta de utilidad por km (COP) |
| `#sgm` | Ajustes | `select` | Gasolina |
| `#smm` | Ajustes | `select` | Mantenimiento y desgaste |
| `#sfm` | Ajustes | `select` | Gastos fijos |
| `#comis` | Ajustes | `div` | comis |
| `#apn` | Ajustes | `input` | Nueva aplicación de ingresos |
| `#apa` | Ajustes | `button` | apa |
| `#apl` | Ajustes | `div` | apl |
| `#saveS` | Ajustes | `button` | saveS |
| `#cpk` | Ajustes | `p` | cpk |
| `#moto-categories` | Ajustes | `details` | moto categories |
| `#gcl` | Ajustes | `div` | gcl |
| `#gcn` | Ajustes | `input` | Nueva categoría de moto |
| `#gca` | Ajustes | `button` | gca |
| `#export-full` | Ajustes | `button` | export full |
| `#export-empty` | Ajustes | `button` | export empty |
| `#exp` | Ajustes | `button` | exp |
| `#csv` | Ajustes | `button` | csv |
| `#bk` | Ajustes | `button` | bk |
| `#imp` | Ajustes | `input` | Pega aquí el archivo de respaldo |
| `#impb` | Ajustes | `button` | impb |
| `#reset-data` | Ajustes | `button` | reset data |
| `#reset-result` | Ajustes | `p` | reset result |
| `#copyright-year` | Ajustes | `span` | copyright year |
| `#msg` | Ajustes | `div` | msg |
| `#portable-data` | Ajustes | `script` | portable data |

## Formularios

Cada formulario agrupa campos con una sola intención. El botón que envía suele tener `type="submit"`; los botones secundarios declaran `type="button"` para evitar enviar el formulario por accidente.

| Formulario | Pantalla / intención | Campos con ID |
| --- | --- | --- |
| `cloud-auth-form` | Mi cuenta | cloud-email, cloud-password |
| `profile-password-form` | profile-password-form | profile-new-password, profile-confirm-password |
| `opening-form` | opening-form | opening-month, opening-amount |
| `wallet-form` | wallet-form | wallet-source, wallet-name, wallet-amount |
| `cloud-recovery-form` | Define una contraseña nueva | cloud-new-password, cloud-confirm-password |

## Botones estáticos

Los botones sin `id` se reconocen por su texto y atributo `data-*`. Si se generan desde JavaScript, busca el `data-*` indicado en el módulo que construye la tarjeta o lista.

| Botón (ID o acción) | Pantalla | Texto visible | Acción identificable |
| --- | --- | --- | --- |
| `data-go=mot` | global | 🏍️ | data-go=mot |
| `data-go=bud` | global | 💰 | data-go=bud |
| `#cloud-login` | global | Iniciar sesión |  |
| `#cloud-signup` | global | Crear cuenta |  |
| `#cloud-forgot` | global | ¿Olvidaste tu contraseña? |  |
| `#profile-save-name` | global | Guardar nombre |  |
| `#profile-remove-avatar` | global | Quitar foto |  |
| `botón sin ID ni acción declarativa` | global | Actualizar contraseña |  |
| `#cloud-logout` | global | Cerrar sesión |  |
| `#cloud-recovery-open` | global | Continuar cambio de contraseña |  |
| `#settings-toggle` | global | ⚙️ | data-go=set |
| `data-p=hoy` | t-ini | Hoy | data-p=hoy |
| `data-p=semana` | t-ini | Semana | data-p=semana |
| `data-p=cal` | t-ini | Este mes | data-p=cal |
| `data-p=cus` | t-ini | Rango | data-p=cus |
| `data-go=reg` | t-ini | 💵 Registrar jornada | data-go=reg |
| `data-go=gas` | t-ini | 🧾 Agregar gasto | data-go=gas |
| `data-scroll-to=wallet-card` | t-ini | 💰 Ver saldos | data-scroll-to=wallet-card |
| `botón sin ID ni acción declarativa` | t-ini | Confirmar saldo inicial |  |
| `#opening-auto` | t-ini | Usar cierre anterior |  |
| `botón sin ID ni acción declarativa` | t-ini | Guardar saldo |  |
| `#payment-plan-settings` | t-ini | Configurar días de pago |  |
| `#add-vehicle` | t-mot | ＋ Agregar moto |  |
| `#mfs` | t-mot | Guardar ficha y calcular obligaciones |  |
| `#edit-ob` | t-mot | ✏️ Editar obligaciones |  |
| `#obs` | t-mot | Guardar cambios |  |
| `#addM` | t-mot | Guardar mantenimiento |  |
| `#addP` | t-mot | Guardar cotización |  |
| `#mca` | t-mot | Agregar |  |
| `#addD` | t-reg | Guardar jornada |  |
| `#journey-clear` | t-reg | Quitar filtros |  |
| `#edit-categories` | t-gas | ✏️ Categorías |  |
| `#addG` | t-gas | Guardar gasto |  |
| `#cancel-expense` | t-gas | Cancelar edición |  |
| `data-p=hoy` | t-res | Hoy | data-p=hoy |
| `data-p=semana` | t-res | Semana | data-p=semana |
| `data-p=cal` | t-res | Este mes | data-p=cal |
| `data-p=ant` | t-res | Mes ant. | data-p=ant |
| `data-p=cus` | t-res | Rango | data-p=cus |
| `botón sin ID ni acción declarativa` | t-bud | × |  |
| `#personal-expense` | t-bud | 🧾 Registrar gasto personal | data-go=gas |
| `#configure-budget` | t-bud | Configurar categorías y metas |  |
| `#badd` | t-bud | Agregar |  |
| `#saveB` | t-bud | Guardar cambios |  |
| `botón sin ID ni acción declarativa` | t-set | × |  |
| `#cloud-save-password` | t-set | Guardar contraseña |  |
| `#cloud-recovery-later` | t-set | Más tarde |  |
| `#apa` | t-set | Agregar |  |
| `#saveS` | t-set | Guardar ajustes |  |
| `#gca` | t-set | Agregar |  |
| `#export-full` | t-set | ⬇ Descargar HTML con mis datos |  |
| `#export-empty` | t-set | ⬇ Descargar HTML sin datos |  |
| `#exp` | t-set | Copiar respaldo completo (JSON) |  |
| `#csv` | t-set | Copiar CSV de movimientos |  |
| `#bk` | t-set | Copiar respaldo automático anterior |  |
| `#impb` | t-set | Restaurar respaldo |  |
| `#reset-data` | t-set | Borrar todos los datos |  |
| `data-t=ini` | t-set | 🏠 INICIO | data-t=ini |
| `data-t=reg` | t-set | 💵 INGRESOS | data-t=reg |
| `data-t=gas` | t-set | 🧾 GASTOS | data-t=gas |
| `data-t=res` | t-set | 📊 FINANZAS | data-t=res |

## Funciones de `app.js`

La guía técnica explica los cálculos y flujos de negocio. Esta lista sirve como índice buscable de todas las funciones declaradas directamente en el archivo; las funciones internas y callbacks se explican con la función que las contiene.

| Función | Ubicación | Responsabilidad por grupo |
| --- | --- | --- |
| `vehicleCopy()` | `app.js` línea 18 | Crea una copia profunda del estado de una moto para que los registros de una ficha no se mezclen con otra. |
| `vehicleSnapshot()` | `app.js` línea 19 | Guarda bajo un ID una instantánea de los campos propios del vehículo activo. |
| `storeActiveVehicle()` | `app.js` línea 20 | Actualiza la ficha guardada de la moto activa antes de guardar o cambiar de vehículo. |
| `restoreActiveVehicle()` | `app.js` línea 21 | Restaura los datos de la ficha elegida al estado activo de la aplicación. |
| `ensureVehicles()` | `app.js` línea 22 | Inicializa o repara la lista de vehículos y garantiza que exista una ficha activa. |
| `renderVehicles()` | `app.js` línea 23 | Construye las opciones del selector de vehículos y deja seleccionada la moto activa. |
| `save()` | `app.js` línea 24 | Actualiza el vehículo activo, marca el estado con hora de modificación y envía los datos a persistencia/sincronización. |
| `$()` | `app.js` línea 25 | Busca un elemento HTML por su ID; atajo central para los selectores DOM. |
| `cop()` | `app.js` línea 27 | Formatea un número como pesos colombianos, sin decimales. |
| `moneyField()` | `app.js` línea 31 | Devuelve un campo de dinero legible o vacío cuando no hay importe. |
| `iso()` | `app.js` línea 48 | Convierte una fecha local al formato ISO AAAA-MM-DD sin desplazar el día por zona horaria. |
| `money()` | `app.js` línea 49 | Limpia separadores y convierte texto de moneda en entero. |
| `num()` | `app.js` línea 50 | Convierte texto con coma decimal a número. |
| `uid()` | `app.js` línea 52 | Genera un identificador numérico aproximado para movimientos nuevos. |
| `range()` | `app.js` línea 53 | Obtiene el intervalo de fechas del filtro de Finanzas activo. |
| `currentWeek()` | `app.js` línea 54 | Calcula inicio, fin y número ISO de la semana para una fecha. |
| `updateWeekLabels()` | `app.js` línea 64 | Refresca las etiquetas de fecha y semana que acompañan los filtros. |
| `calc()` | `app.js` línea 71 | Agrega ingresos, comisiones, km, horas, gasolina, mantenimiento, gastos y saldos del período. |
| `openingBalance()` | `app.js` línea 88 | Obtiene el saldo inicial de un mes desde las aperturas y movimientos anteriores guardados. |
| `row()` | `app.js` línea 97 | Construye una fila de etiqueta y valor para resúmenes financieros. |
| `renderSet()` | `app.js` línea 98 | Carga los valores guardados en los campos de Ajustes. |
| `all()` | `app.js` línea 100 | Aplica migraciones/valores por defecto y vuelve a dibujar los módulos dependientes del estado. |
| `esc()` | `app.js` línea 106 | Codifica texto dinámico para insertarlo de forma segura en HTML. |
| `fix()` | `app.js` línea 107 | Inicializa colecciones y valores por defecto, aplica migraciones y repara registros auxiliares. |
| `dailyGoalProjection()` | `app.js` línea 108 | Calcula metas diarias y km necesarios usando gastos del presupuesto, comisiones, gasolina y mantenimiento. |
| `renderBud()` | `app.js` línea 118 | Calcula y dibuja resumen, avance, exceso y comparación presupuesto vs gastado del mes elegido. |
| `buildBud()` | `app.js` línea 163 | Construye los editores de categoría, monto mensual y día de pago. |
| `applyBud()` | `app.js` línea 164 | Aplica cambios de categorías, incluidos renombres y eliminaciones, a los registros relacionados. |
| `saveBudgetCategories()` | `app.js` línea 183 | Valida y guarda los cambios de presupuesto y categorías. |
| `rng()` | `app.js` línea 206 | Resuelve los límites de fecha del filtro (hoy, semana, mes anterior, mes o rango manual). |
| `bump()` | `app.js` línea 207 | Ajusta el kilometraje máximo del selector de intervalos. |
| `renderMoto()` | `app.js` línea 208 | Carga en pantalla la ficha editable del vehículo y sus datos técnicos. |
| `reserveLine()` | `app.js` línea 214 | Calcula una reserva por jornada para gastos de moto del período. |
| `evo()` | `app.js` línea 218 | Genera la serie de datos utilizada por la gráfica de evolución reciente. |
| `renderIni2()` | `app.js` línea 289 | Actualiza los resúmenes complementarios que acompañan la tarjeta principal de Inicio. |
| `bindDateRange()` | `app.js` línea 292 | Conecta los campos Desde/Hasta para mantener un rango de fechas válido. |
| `update()` | `app.js` línea 295 | Corrige el límite opuesto de un rango cuando el usuario cambia una fecha. |
| `getCom()` | `app.js` línea 305 | Lee el porcentaje de comisión configurado para cada aplicación. |
| `renderCom()` | `app.js` línea 306 | Dibuja campos para configurar las comisiones de las aplicaciones. |
| `cnt()` | `app.js` línea 311 | Cuenta registros que coinciden con la condición indicada. |
| `comps()` | `app.js` línea 312 | Une componentes de mantenimiento predeterminados y personalizados. |
| `ivOf()` | `app.js` línea 313 | Busca el intervalo recomendado por componente para estimar el siguiente servicio. |
| `copyT()` | `app.js` línea 314 | Copia texto al portapapeles con alternativa para navegadores sin Clipboard API. |
| `cdel()` | `app.js` línea 315 | Exige una segunda confirmación antes de ejecutar el borrado asociado. |
| `closeSettingsOverlay()` | `app.js` línea 320 | Cierra el panel flotante de Ajustes y restablece su estado accesible. |
| `toggleSettingsOverlay()` | `app.js` línea 326 | Abre o cierra el panel de Ajustes desde el engranaje. |
| `nextM()` | `app.js` línea 374 | Calcula próximos mantenimientos por kilometraje/meses y marca los urgentes. |
| `alerts()` | `app.js` línea 375 | Prepara alertas de documentos y mantenimiento próximos o vencidos. |
| `renderMoto2()` | `app.js` línea 379 | Dibuja costos, consumos y métricas complementarias de Mi moto. |
| `partDescription()` | `app.js` línea 386 | Arma el texto legible de una cotización de repuesto. |
| `quoteRange()` | `app.js` línea 390 | Muestra el intervalo mínimo–máximo de costo de una cotización. |
| `renderParts()` | `app.js` línea 397 | Lista cotizaciones guardadas de repuestos y mano de obra. |
| `loadPartQuote()` | `app.js` línea 412 | Carga en el editor el precio/descripción de la cotización seleccionada. |
| `setTtl()` | `app.js` línea 456 | Actualiza el título de pantalla según la sección activa. |
| `showTab()` | `app.js` línea 457 | Activa la pantalla elegida, actualiza navegación y encabezado y sube al inicio. |
| `syncApps()` | `app.js` línea 459 | Combina las aplicaciones predefinidas con las añadidas por el usuario. |
| `cn()` | `app.js` línea 460 | Formatea números enteros con separador regional colombiano. |
| `buildDay()` | `app.js` línea 461 | Construye campos de ingresos para cada aplicación activa. |
| `updateDayValue()` | `app.js` línea 467 | Recalcula el total visible de la jornada mientras se editan valores. |
| `updateJourneySaveState()` | `app.js` línea 472 | Indica si la fecha seleccionada permite guardar una jornada o actualizar una existente. |
| `loadDay()` | `app.js` línea 473 | Rellena el formulario con los ingresos, km y horas guardados para la fecha. |
| `renderAx()` | `app.js` línea 476 | Lista aplicaciones personalizadas y habilita su eliminación cuando no tienen registros. |
| `weekdayIndex()` | `app.js` línea 480 | Devuelve el índice de día de semana usando fecha local segura. |
| `fd()` | `app.js` línea 484 | Formatea fecha ISO como fecha localizada con día de semana. |
| `updateDateWeekday()` | `app.js` línea 490 | Actualiza la etiqueta junto al control de fecha modificado. |
| `setupDateWeekdays()` | `app.js` línea 495 | Asocia eventos de cambio a los campos de fecha que muestran día de semana. |
| `refreshDateWeekdays()` | `app.js` línea 513 | Vuelve a calcular las etiquetas de día de semana de todos los controles. |
| `dmy()` | `app.js` línea 516 | Alias de formato de fecha usado por vistas de obligaciones y movimientos. |
| `renderIni()` | `app.js` línea 517 | Construye saldo, meta, métricas, gastos desplegables, pagos, comparativo y tendencia de Inicio. |
| `paymentDate()` | `app.js` línea 600 | Calcula la fecha de vencimiento del día configurado, ajustándola al último día del mes. |
| `paymentState()` | `app.js` línea 601 | Determina presupuesto, gastos acumulados y estado pagado/pendiente de una categoría/mes. |
| `remainingBudgetPayment()` | `app.js` línea 602 | Devuelve el monto del presupuesto que aún falta cubrir. |
| `renderPaymentPlan()` | `app.js` línea 604 | Dibuja los pagos de la semana seleccionada y controles de estado. |
| `entry()` | `app.js` línea 631 | Construye una fila HTML de pago con categoría, valor, vencimiento y casilla de estado. |
| `renderPaymentHistory()` | `app.js` línea 637 | Agrupa pagos por mes, aplica filtro de estado y presenta conteos. |
| `updatePaymentStatus()` | `app.js` línea 663 | Marca/desmarca un pago, registra o retira solo el ajuste automático, guarda y repinta Inicio/Presupuesto. |
| `renderWeekdayProfit()` | `app.js` línea 667 | Agrupa resultados por día de la semana para el período seleccionado. |
| `renderRes()` | `app.js` línea 689 | Calcula y presenta métricas de Finanzas, costos, reservas y rentabilidad. |
| `amountShare()` | `app.js` línea 691 | Calcula la proporción porcentual que representa un importe en el total. |
| `renderJ()` | `app.js` línea 718 | Dibuja el historial de jornadas y sus acciones de editar/borrar. |
| `dd()` | `app.js` línea 734 | Calcula días que faltan o han pasado entre hoy y una fecha. |
| `addYearsISO()` | `app.js` línea 735 | Suma años a una fecha ISO y ajusta días inválidos de febrero/mes. |
| `obligationDate()` | `app.js` línea 736 | Obtiene fecha de vencimiento guardada o estima tecnomecánica desde matrícula. |
| `soatReference()` | `app.js` línea 737 | Entrega la tarifa de referencia SOAT 2026 según cilindraje disponible. |
| `taxReference()` | `app.js` línea 738 | Calcula impuesto vehicular de referencia 2026 con avalúo y tarifa. |
| `oblList()` | `app.js` línea 739 | Construye la lista de obligaciones con fecha, días restantes y costo estimado. |
| `oblAlerts()` | `app.js` línea 740 | Dibuja alertas de obligaciones y servicios, con atajo a Mi moto. |
| `obligationLabel()` | `app.js` línea 741 | Acorta el nombre visible de una obligación para tarjetas compactas. |
| `projectedValue()` | `app.js` línea 742 | Elige valor manual o estimación disponible para una obligación. |
| `loadOb()` | `app.js` línea 743 | Carga valores de vencimientos, costos y documentos en el editor. |
| `renderOb()` | `app.js` línea 749 | Dibuja lista e información de obligaciones vehiculares. |
| `toggleObEditor()` | `app.js` línea 762 | Abre o recoge el formulario de edición de documentos/obligaciones. |

## Funciones de los módulos JavaScript

| Módulo | Qué hace cada grupo de funciones |
| --- | --- |
| `js/wallets.js` | `selectWallet` elige una cuenta; `renderWallet` repinta la lista y saldos; `refreshOpening` actualiza el saldo inicial mostrado; los manejadores de formulario guardan, editan y eliminan cuentas/saldos. |
| `js/expenses.js` | `motoGroup` clasifica gastos de moto; `expenseRecords`/`expenseCategories` preparan los datos de selectores; `refreshExpenseFields` actualiza campos dependientes; `updateCategoryBalance` enseña saldo restante; `renderGC` dibuja categorías; `clearExpenseForm`/`openExpense` reinician o cargan edición; `renderExpenseBreakdown` agrega costos; `renderHist` filtra/dibuja movimientos; `compressReceipt` reduce recibos; eventos guardan, editan y borran gastos. |
| `js/date-ui.js` | `setupDateWeekdays` conecta los controles de fecha; `updateDateWeekday`/`refreshDateWeekdays` mantienen la etiqueta del día coherente con la fecha elegida. |
| `js/cloud.js` | `renderProfileMenu`/`setCloudUI` reflejan sesión y perfil; `authCall`, `refreshSession`, `ensureSession`, `cloudFetch` y `connectAccount` gestionan autenticación; `queueSave`, `synchronize`, `readAccount` y `markConflict` sincronizan y resuelven versiones; `resizeProfileAvatar` comprime la foto; `downloadPortable` exporta datos. |
| `js/bootstrap.js` | Escribe el año actual en el campo de copyright. |
| `js/service-worker.js` | Registra `sw.js` cuando la página se sirve por HTTP/HTTPS para habilitar instalación y uso offline. |


## Índice de selectores CSS

Lista cada selector CSS definido en `styles.css` (incluidas reglas de estado y responsive). La descripción del selector indica qué elemento o estado recibe la regla; sus declaraciones concretas —tamaño, espaciado, tipografía, borde o color— se leen en la regla con el mismo selector. Las variables de color se documentan en la guía técnica.

| Selector | Alcance / propósito reconocible |
| --- | --- |
| `.button-link` | Presentación del elemento o componente nombrado |
| `.vehicle-links` | Presentación del elemento o componente nombrado |
| `html` | Presentación del elemento o componente nombrado |
| `button, input, select, textarea, summary` | Presentación del elemento o componente nombrado |
| `button` | Presentación del elemento o componente nombrado |
| `button:active` | Estado de interacción, accesibilidad o detalle visual |
| `nav` | Presentación del elemento o componente nombrado |
| `body` | Presentación del elemento o componente nombrado |
| `.card` | Presentación del elemento o componente nombrado |
| `*, *::before, *::after` | Estado de interacción, accesibilidad o detalle visual |
| `:root` | Tokens del tema y esquema de color |
| `:root:not([data-theme="light"])` | Tokens del tema y esquema de color |
| `:root[data-theme="dark"]` | Tokens del tema y esquema de color |
| `*,*::before,*::after` | Estado de interacción, accesibilidad o detalle visual |
| `body::before` | Estado de interacción, accesibilidad o detalle visual |
| `h1,h2` | Presentación del elemento o componente nombrado |
| `h1` | Presentación del elemento o componente nombrado |
| `h2` | Presentación del elemento o componente nombrado |
| `label` | Presentación del elemento o componente nombrado |
| `input,select` | Presentación del elemento o componente nombrado |
| `input:focus-visible,select:focus-visible,button:focus-visible` | Estado de interacción, accesibilidad o detalle visual |
| `.row` | Presentación del elemento o componente nombrado |
| `button.sec` | Presentación del elemento o componente nombrado |
| `button.x` | Presentación del elemento o componente nombrado |
| `nav button` | Presentación del elemento o componente nombrado |
| `nav button.on` | Presentación del elemento o componente nombrado |
| `.chips` | Presentación del elemento o componente nombrado |
| `.chips button` | Presentación del elemento o componente nombrado |
| `.hero` | Presentación del elemento o componente nombrado |
| `.big` | Presentación del elemento o componente nombrado |
| `.pos` | Presentación del elemento o componente nombrado |
| `.neg` | Presentación del elemento o componente nombrado |
| `.mute` | Presentación del elemento o componente nombrado |
| `.kv` | Presentación del elemento o componente nombrado |
| `.kv:last-child` | Estado de interacción, accesibilidad o detalle visual |
| `.tbl` | Presentación del elemento o componente nombrado |
| `table` | Presentación del elemento o componente nombrado |
| `th,td` | Presentación del elemento o componente nombrado |
| `th:first-child,td:first-child` | Estado de interacción, accesibilidad o detalle visual |
| `th` | Presentación del elemento o componente nombrado |
| `.item` | Presentación del elemento o componente nombrado |
| `.item:last-child` | Estado de interacción, accesibilidad o detalle visual |
| `.brow` | Presentación del elemento o componente nombrado |
| `.brow input` | Presentación del elemento o componente nombrado |
| `#mini,#imini,#fmini` | Presentación del elemento o componente nombrado |
| `.tile` | Presentación del elemento o componente nombrado |
| `.tile .num` | Presentación del elemento o componente nombrado |
| `input[type=date],input[type=month]` | Presentación del elemento o componente nombrado |
| `input[type=date]::-webkit-date-and-time-value,input[type=month]::-webkit-date-and-time-value` | Presentación del elemento o componente nombrado |
| `[hidden]` | Presentación del elemento o componente nombrado |
| `.nota` | Presentación del elemento o componente nombrado |
| `.al` | Presentación del elemento o componente nombrado |
| `.al:last-child` | Estado de interacción, accesibilidad o detalle visual |
| `.al>div` | Presentación del elemento o componente nombrado |
| `.alh` | Presentación del elemento o componente nombrado |
| `.alh span` | Presentación del elemento o componente nombrado |
| `.fil` | Presentación del elemento o componente nombrado |
| `.fil input,.fil select` | Presentación del elemento o componente nombrado |
| `.tile .mute` | Presentación del elemento o componente nombrado |
| `.tile .sub` | Presentación del elemento o componente nombrado |
| `.kv span` | Presentación del elemento o componente nombrado |
| `.kv b` | Presentación del elemento o componente nombrado |
| `.item>div` | Presentación del elemento o componente nombrado |
| `.row>*` | Presentación del elemento o componente nombrado |
| `.jt` | Presentación del elemento o componente nombrado |
| `.jt th,.jt td` | Presentación del elemento o componente nombrado |
| `.jt .ic` | Presentación del elemento o componente nombrado |
| `.jt tr.tot td` | Presentación del elemento o componente nombrado |
| `nav button span` | Presentación del elemento o componente nombrado |
| `.dot` | Presentación del elemento o componente nombrado |
| `.bar` | Presentación del elemento o componente nombrado |
| `.bar>div` | Presentación del elemento o componente nombrado |
| `.sec-tab` | Presentación del elemento o componente nombrado |
| `.sec-tab.on` | Presentación del elemento o componente nombrado |
| `#msg` | Presentación del elemento o componente nombrado |
| `#msg.show` | Presentación del elemento o componente nombrado |
| `:root, :root[data-theme="light"]` | Tokens del tema y esquema de color |
| `button:hover` | Estado de interacción, accesibilidad o detalle visual |
| `input, select` | Presentación del elemento o componente nombrado |
| `h1, h2, .tile .num, .big` | Presentación del elemento o componente nombrado |
| `.mast` | Presentación del elemento o componente nombrado |
| `.mark` | Presentación del elemento o componente nombrado |
| `#cloud-recovery-dialog` | Presentación del elemento o componente nombrado |
| `#cloud-recovery-dialog::backdrop` | Presentación del elemento o componente nombrado |
| `#cloud-recovery-dialog h2` | Presentación del elemento o componente nombrado |
| `#cloud-recovery-dialog form` | Presentación del elemento o componente nombrado |
| `#cloud-recovery-msg` | Presentación del elemento o componente nombrado |
| `.mast-title` | Presentación del elemento o componente nombrado |
| `.profile-menu` | Presentación del elemento o componente nombrado |
| `.profile-menu > summary` | Presentación del elemento o componente nombrado |
| `.profile-menu > summary::-webkit-details-marker` | Presentación del elemento o componente nombrado |
| `.profile-menu > summary:hover, .profile-menu[open] > summary` | Estado de interacción, accesibilidad o detalle visual |
| `.profile-menu > summary:focus-visible` | Estado de interacción, accesibilidad o detalle visual |
| `.profile-menu > summary .profile-icon` | Presentación del elemento o componente nombrado |
| `.profile-icon` | Presentación del elemento o componente nombrado |
| `.profile-avatar` | Presentación del elemento o componente nombrado |
| `.profile-avatar[hidden], .avatar-preview[hidden]` | Presentación del elemento o componente nombrado |
| `.profile-popover` | Presentación del elemento o componente nombrado |
| `.profile-popover h2.profile-heading` | Presentación del elemento o componente nombrado |
| `.profile-popover label` | Presentación del elemento o componente nombrado |
| `.profile-popover input` | Presentación del elemento o componente nombrado |
| `.profile-popover button` | Presentación del elemento o componente nombrado |
| `.profile-popover .profile-actions` | Presentación del elemento o componente nombrado |
| `.profile-popover .profile-actions button` | Presentación del elemento o componente nombrado |
| `.profile-subview-close` | Presentación del elemento o componente nombrado |
| `.profile-note, .profile-message` | Presentación del elemento o componente nombrado |
| `.profile-message` | Presentación del elemento o componente nombrado |
| `.profile-identity` | Presentación del elemento o componente nombrado |
| `.profile-avatar-frame` | Presentación del elemento o componente nombrado |
| `.profile-avatar-frame > .avatar-preview, .profile-avatar-frame > .profile-placeholder` | Presentación del elemento o componente nombrado |
| `.profile-avatar-frame > .avatar-preview` | Presentación del elemento o componente nombrado |
| `.profile-avatar-frame.has-avatar > .profile-placeholder, .profile-avatar-frame:not(.has-avatar) > .avatar-preview` | Presentación del elemento o componente nombrado |
| `.profile-placeholder` | Presentación del elemento o componente nombrado |
| `.profile-identity-copy` | Presentación del elemento o componente nombrado |
| `.profile-identity-copy h2` | Presentación del elemento o componente nombrado |
| `.profile-email` | Presentación del elemento o componente nombrado |
| `.profile-section` | Presentación del elemento o componente nombrado |
| `.profile-section > summary` | Presentación del elemento o componente nombrado |
| `.profile-section > summary::-webkit-details-marker` | Presentación del elemento o componente nombrado |
| `.profile-section > summary::after` | Estado de interacción, accesibilidad o detalle visual |
| `.profile-section[open] > summary::after` | Estado de interacción, accesibilidad o detalle visual |
| `.profile-section form` | Presentación del elemento o componente nombrado |
| `.profile-section form button` | Presentación del elemento o componente nombrado |
| `.accordion` | Presentación del elemento o componente nombrado |
| `.accordion > summary` | Presentación del elemento o componente nombrado |
| `.accordion > summary::-webkit-details-marker` | Presentación del elemento o componente nombrado |
| `.accordion > summary::after` | Estado de interacción, accesibilidad o detalle visual |
| `.accordion[open] > summary::after` | Estado de interacción, accesibilidad o detalle visual |
| `.accordion > summary h2` | Presentación del elemento o componente nombrado |
| `.accordion-body` | Presentación del elemento o componente nombrado |
| `.accordion-body > :first-child` | Estado de interacción, accesibilidad o detalle visual |
| `.accordion-body > :last-child` | Estado de interacción, accesibilidad o detalle visual |
| `.category-editor` | Presentación del elemento o componente nombrado |
| `.category-editor > summary` | Presentación del elemento o componente nombrado |
| `.category-editor > summary::-webkit-details-marker` | Presentación del elemento o componente nombrado |
| `.category-editor > summary::after` | Estado de interacción, accesibilidad o detalle visual |
| `.category-editor[open] > summary::after` | Estado de interacción, accesibilidad o detalle visual |
| `.category-editor-fields` | Presentación del elemento o componente nombrado |
| `.category-editor-field` | Presentación del elemento o componente nombrado |
| `.category-editor-fields label` | Presentación del elemento o componente nombrado |
| `.category-editor-fields input, .category-editor-fields select` | Presentación del elemento o componente nombrado |
| `.category-editor-fields button` | Presentación del elemento o componente nombrado |
| `.payment-plan-list` | Presentación del elemento o componente nombrado |
| `.payment-plan-entry` | Presentación del elemento o componente nombrado |
| `.payment-plan-entry.overdue` | Presentación del elemento o componente nombrado |
| `.payment-plan-entry-top, .payment-plan-entry-bottom` | Presentación del elemento o componente nombrado |
| `.payment-plan-entry-top b` | Presentación del elemento o componente nombrado |
| `.payment-plan-entry-bottom` | Presentación del elemento o componente nombrado |
| `.payment-plan-entry .payment-check` | Presentación del elemento o componente nombrado |
| `.payment-plan-entry .payment-check input` | Presentación del elemento o componente nombrado |
| `.payment-plan-total` | Presentación del elemento o componente nombrado |
| `.payment-plan-paid` | Presentación del elemento o componente nombrado |
| `.payment-plan-card > button` | Presentación del elemento o componente nombrado |
| `.brand` | Presentación del elemento o componente nombrado |
| `.mast small` | Presentación del elemento o componente nombrado |
| `.mast-title .brand` | Presentación del elemento o componente nombrado |
| `#cst` | Presentación del elemento o componente nombrado |
| `#today` | Presentación del elemento o componente nombrado |
| `#chips` | Presentación del elemento o componente nombrado |
| `.chips .sec` | Presentación del elemento o componente nombrado |
| `.card > h2` | Presentación del elemento o componente nombrado |
| `.card p` | Presentación del elemento o componente nombrado |
| `.hero .mute, .hero .pos` | Presentación del elemento o componente nombrado |
| `.hero .neg` | Presentación del elemento o componente nombrado |
| `.hero > .map + .mute, .tile > .mute:first-child` | Estado de interacción, accesibilidad o detalle visual |
| `.hero > .map + .mute` | Presentación del elemento o componente nombrado |
| `.map` | Presentación del elemento o componente nombrado |
| `.hero #inv` | Presentación del elemento o componente nombrado |
| `.actions` | Presentación del elemento o componente nombrado |
| `.actions button` | Presentación del elemento o componente nombrado |
| `#mini, #imini, #fmini, .row` | Presentación del elemento o componente nombrado |
| `.tile .num[data-fit]` | Presentación del elemento o componente nombrado |
| `.kv > :last-child` | Estado de interacción, accesibilidad o detalle visual |
| `.item > span, .alh > *` | Presentación del elemento o componente nombrado |
| `.fil select` | Presentación del elemento o componente nombrado |
| `.card.nota` | Presentación del elemento o componente nombrado |
| `nav .nav-icon` | Presentación del elemento o componente nombrado |
| `nav .nav-label` | Presentación del elemento o componente nombrado |
| `.sec-tab#t-ini.on` | Presentación del elemento o componente nombrado |
| `.sec-tab#t-ini.on > *` | Presentación del elemento o componente nombrado |
| `#t-ini.on > .card:not(.hero)` | Presentación del elemento o componente nombrado |
| `#imini` | Presentación del elemento o componente nombrado |
| `.date-range, .sec-tab#t-ini.on > .date-range` | Presentación del elemento o componente nombrado |
| `.date-range label` | Presentación del elemento o componente nombrado |
| `.date-range input` | Presentación del elemento o componente nombrado |
| `#bcat .brow` | Presentación del elemento o componente nombrado |
| `#bcat .brow.mute` | Presentación del elemento o componente nombrado |
| `#bcat .brow.mute > :last-child` | Estado de interacción, accesibilidad o detalle visual |
| `#bcat .brow.mute > :nth-child(2)` | Estado de interacción, accesibilidad o detalle visual |
| `.parts-list` | Presentación del elemento o componente nombrado |
| `.part-quote` | Presentación del elemento o componente nombrado |
| `.part-quote h3` | Presentación del elemento o componente nombrado |
| `.part-quote p` | Presentación del elemento o componente nombrado |
| `.part-edit` | Presentación del elemento o componente nombrado |
| `.part-editor` | Presentación del elemento o componente nombrado |
| `.part-editor summary` | Presentación del elemento o componente nombrado |
| `.part-editor textarea` | Presentación del elemento o componente nombrado |
| `.category-row` | Presentación del elemento o componente nombrado |
| `.expense-actions` | Presentación del elemento o componente nombrado |
| `#chips button[data-p="semana"]` | Presentación del elemento o componente nombrado |
| `#fnota > p` | Presentación del elemento o componente nombrado |
| `.reserve-line` | Presentación del elemento o componente nombrado |
| `.reserve-amount, .daily-value` | Presentación del elemento o componente nombrado |
| `#fnota .reserve-line > small` | Presentación del elemento o componente nombrado |
| `.daily-head` | Presentación del elemento o componente nombrado |
| `.daily-chart` | Presentación del elemento o componente nombrado |
| `.daily-chart.mixed` | Presentación del elemento o componente nombrado |
| `.daily-chart.losses` | Presentación del elemento o componente nombrado |
| `.daily-row` | Presentación del elemento o componente nombrado |
| `.daily-row time` | Presentación del elemento o componente nombrado |
| `.daily-value` | Presentación del elemento o componente nombrado |
| `.daily-track` | Presentación del elemento o componente nombrado |
| `.daily-track::after` | Estado de interacción, accesibilidad o detalle visual |
| `.daily-bar` | Presentación del elemento o componente nombrado |
| `.mixed .daily-bar` | Presentación del elemento o componente nombrado |
| `.daily-bar.gain` | Presentación del elemento o componente nombrado |
| `.daily-bar.loss` | Presentación del elemento o componente nombrado |
| `#imini, #mini, #fmini` | Presentación del elemento o componente nombrado |
| `.kv:not(.reserve-line)` | Presentación del elemento o componente nombrado |
| `.kv > :nth-child(2)` | Estado de interacción, accesibilidad o detalle visual |
| `.tile .sub, .item, .al > div, .reserve-line` | Presentación del elemento o componente nombrado |
| `.item > :first-child` | Estado de interacción, accesibilidad o detalle visual |
| `.item > :last-child:not(:first-child)` | Estado de interacción, accesibilidad o detalle visual |
| `.row > *` | Presentación del elemento o componente nombrado |
| `#bcat .brow:not(.mute)` | Presentación del elemento o componente nombrado |
| `#bcat .brow:not(.mute) > :first-child` | Estado de interacción, accesibilidad o detalle visual |
| `.big[data-fit]` | Presentación del elemento o componente nombrado |
| `#bcat .brow:not(.mute)::before` | Estado de interacción, accesibilidad o detalle visual |
| `#wallet-summary` | Presentación del elemento o componente nombrado |
| `#wallet-summary > div` | Presentación del elemento o componente nombrado |
| `#wallet-summary strong` | Presentación del elemento o componente nombrado |
| `#wallet-summary b` | Presentación del elemento o componente nombrado |
| `.wallet-total` | Presentación del elemento o componente nombrado |
| `#wallet-summary .outside-margin` | Presentación del elemento o componente nombrado |
| `.wallet-account` | Presentación del elemento o componente nombrado |
| `.wallet-account strong` | Presentación del elemento o componente nombrado |
| `.wallet-account b` | Presentación del elemento o componente nombrado |
| `.wallet-account > div` | Presentación del elemento o componente nombrado |
| `#wallet-card .wallet-account button` | Presentación del elemento o componente nombrado |
| `#wallet-editor, #opening-editor` | Presentación del elemento o componente nombrado |
| `#wallet-editor summary, #opening-editor summary` | Presentación del elemento o componente nombrado |
| `.wallet-account [data-edit]` | Presentación del elemento o componente nombrado |
| `#ttl` | Presentación del elemento o componente nombrado |
| `#t-ini.on > #wallet-card` | Presentación del elemento o componente nombrado |
| `.wallet-short` | Presentación del elemento o componente nombrado |
| `.wallet-over` | Presentación del elemento o componente nombrado |
| `:root[data-theme="dark"] .wallet-short` | Tokens del tema y esquema de color |
| `:root[data-theme="dark"] .wallet-over` | Tokens del tema y esquema de color |
| `:root:not([data-theme="light"]) .wallet-short` | Tokens del tema y esquema de color |
| `:root:not([data-theme="light"]) .wallet-over` | Tokens del tema y esquema de color |
| `.gross-share` | Presentación del elemento o componente nombrado |
| `.income-grid` | Presentación del elemento o componente nombrado |
| `.income-field` | Presentación del elemento o componente nombrado |
| `.income-field span` | Presentación del elemento o componente nombrado |
| `.field-pair` | Presentación del elemento o componente nombrado |
| `.field-output` | Presentación del elemento o componente nombrado |
| `.category-picker` | Presentación del elemento o componente nombrado |
| `.category-picker button` | Presentación del elemento o componente nombrado |
| `.category-balance` | Presentación del elemento o componente nombrado |
| `.category-balance.over` | Presentación del elemento o componente nombrado |
| `.expense-values:has(#expense-km[hidden])` | Presentación del elemento o componente nombrado |
| `.date-box` | Presentación del elemento o componente nombrado |
| `.date-box input[type=date]` | Presentación del elemento o componente nombrado |
| `.date-box:focus-within` | Estado de interacción, accesibilidad o detalle visual |
| `.date-weekday` | Presentación del elemento o componente nombrado |
| `.close-heading` | Presentación del elemento o componente nombrado |
| `.close-heading h2, .close-heading label, .close-totals label` | Presentación del elemento o componente nombrado |
| `.close-heading .date-box` | Presentación del elemento o componente nombrado |
| `.close-totals` | Presentación del elemento o componente nombrado |
| `.close-totals label` | Presentación del elemento o componente nombrado |
| `.close-totals input, .close-totals output` | Presentación del elemento o componente nombrado |
| `.close-totals output` | Presentación del elemento o componente nombrado |
| `#t-ini .hero` | Presentación del elemento o componente nombrado |
| `#t-ini .hero .big` | Presentación del elemento o componente nombrado |
| `#t-ini .home-summary` | Presentación del elemento o componente nombrado |
| `.home-summary .hero` | Presentación del elemento o componente nombrado |
| `.home-summary #imini` | Presentación del elemento o componente nombrado |
| `.home-summary .tile` | Presentación del elemento o componente nombrado |
| `.home-summary .tile .sub` | Presentación del elemento o componente nombrado |
| `.card :where(details, form, input, select, textarea, button)` | Presentación del elemento o componente nombrado |
| `#wallet-form, #opening-form` | Presentación del elemento o componente nombrado |
| `#wallet-form > *` | Presentación del elemento o componente nombrado |
| `#wallet-form button, .card label` | Presentación del elemento o componente nombrado |
| `#reset-data` | Presentación del elemento o componente nombrado |
| `[data-portable] .html-exports` | Presentación del elemento o componente nombrado |
| `h3` | Presentación del elemento o componente nombrado |
| `label, .mute` | Presentación del elemento o componente nombrado |
| `button, .profile-popover button` | Presentación del elemento o componente nombrado |
| `input, select, textarea` | Presentación del elemento o componente nombrado |
| `h1, h2, h3` | Presentación del elemento o componente nombrado |
| `.row, .actions, .income-grid` | Presentación del elemento o componente nombrado |
| `.row > *, .actions > *, .income-grid > *` | Presentación del elemento o componente nombrado |
| `.actions > button` | Presentación del elemento o componente nombrado |
| `.kv > span` | Presentación del elemento o componente nombrado |
| `.kv > b, .kv > :last-child` | Estado de interacción, accesibilidad o detalle visual |
| `.home-summary` | Presentación del elemento o componente nombrado |
| `.home-summary .tile .mute:first-child` | Estado de interacción, accesibilidad o detalle visual |
| `.home-summary .tile .num` | Presentación del elemento o componente nombrado |
| `.hero-eyebrow` | Presentación del elemento o componente nombrado |
| `.hero-description` | Presentación del elemento o componente nombrado |
| `#ichips` | Presentación del elemento o componente nombrado |
| `.chips button:not(.sec)` | Presentación del elemento o componente nombrado |
| `.home-summary .tile:last-child:nth-child(odd)` | Estado de interacción, accesibilidad o detalle visual |
| `.home-summary .tile:last-child:nth-child(odd) .num` | Estado de interacción, accesibilidad o detalle visual |
| `.balance-hero` | Presentación del elemento o componente nombrado |
| `.balance-part` | Presentación del elemento o componente nombrado |
| `.balance-label` | Presentación del elemento o componente nombrado |
| `.balance-value` | Presentación del elemento o componente nombrado |
| `.balance-operator` | Presentación del elemento o componente nombrado |
| `.balance-total .balance-value` | Presentación del elemento o componente nombrado |
| `.home-balance-heading` | Presentación del elemento o componente nombrado |
| `.balance-hero .balance-part` | Presentación del elemento o componente nombrado |
| `.home-activity-heading` | Presentación del elemento o componente nombrado |
| `.home-summary .summary-tile` | Presentación del elemento o componente nombrado |
| `.summary-tile h3` | Presentación del elemento o componente nombrado |
| `.summary-tile .num` | Presentación del elemento o componente nombrado |
| `.summary-note` | Presentación del elemento o componente nombrado |
| `.summary-expenses .summary-link` | Presentación del elemento o componente nombrado |
| `.home-expense-overview > summary` | Presentación del elemento o componente nombrado |
| `.home-expense-overview > summary::-webkit-details-marker` | Presentación del elemento o componente nombrado |
| `.home-expense-overview > summary::after` | Estado de interacción, accesibilidad o detalle visual |
| `.home-expense-overview[open] > summary::after` | Estado de interacción, accesibilidad o detalle visual |
| `.home-expense-group > summary` | Presentación del elemento o componente nombrado |
| `.home-expense-line` | Presentación del elemento o componente nombrado |
| `.home-expense-line small` | Presentación del elemento o componente nombrado |
| `.home-journey` | Presentación del elemento o componente nombrado |
| `.home-operating-grid` | Presentación del elemento o componente nombrado |
| `.home-operating-tile` | Presentación del elemento o componente nombrado |
| `.home-operating-tile h3` | Presentación del elemento o componente nombrado |
| `.home-operating-tile .num` | Presentación del elemento o componente nombrado |
| `.home-cost-label, .home-cost-reserve` | Presentación del elemento o componente nombrado |
| `.home-cost-reserve b` | Presentación del elemento o componente nombrado |
| `.home-summary .summary-tile, .home-operating-tile` | Presentación del elemento o componente nombrado |
| `.home-activity-heading h2` | Presentación del elemento o componente nombrado |
| `.home-activity-heading time` | Presentación del elemento o componente nombrado |
| `.home-expense-details` | Presentación del elemento o componente nombrado |
| `.home-expense-group` | Presentación del elemento o componente nombrado |
| `.home-expense-group > summary::-webkit-details-marker` | Presentación del elemento o componente nombrado |
| `.home-expense-group > summary::after` | Estado de interacción, accesibilidad o detalle visual |
| `.home-expense-group[open] > summary::after` | Estado de interacción, accesibilidad o detalle visual |
| `.home-expense-group > summary b` | Presentación del elemento o componente nombrado |
| `.home-expense-list` | Presentación del elemento o componente nombrado |
| `.home-expense-line > span` | Presentación del elemento o componente nombrado |
| `.home-expense-line b` | Presentación del elemento o componente nombrado |
| `.home-expense-line strong` | Presentación del elemento o componente nombrado |
| `.home-expense-empty, .home-expense-more` | Presentación del elemento o componente nombrado |
| `.journey-compact` | Presentación del elemento o componente nombrado |
| `.journey-compact span` | Presentación del elemento o componente nombrado |
| `.journey-compact b` | Presentación del elemento o componente nombrado |
| `.summary-net .num` | Presentación del elemento o componente nombrado |
| `.summary-net .num.neg` | Presentación del elemento o componente nombrado |
| `.expense-history-drawer` | Presentación del elemento o componente nombrado |
| `.expense-drawer-heading` | Presentación del elemento o componente nombrado |
| `.expense-drawer-heading::-webkit-details-marker` | Presentación del elemento o componente nombrado |
| `.expense-drawer-heading::after` | Estado de interacción, accesibilidad o detalle visual |
| `.expense-history-drawer[open] > .expense-drawer-heading::after` | Estado de interacción, accesibilidad o detalle visual |
| `.expense-drawer-heading > span:first-child` | Estado de interacción, accesibilidad o detalle visual |
| `.expense-drawer-hint` | Presentación del elemento o componente nombrado |
| `.expense-history-content` | Presentación del elemento o componente nombrado |
| `.expense-history-content .fil` | Presentación del elemento o componente nombrado |
| `.expense-history-content .fil > *` | Presentación del elemento o componente nombrado |
| `.expense-history-content #gfc` | Presentación del elemento o componente nombrado |
| `.expense-section-title` | Presentación del elemento o componente nombrado |
| `.expense-month-breakdown` | Presentación del elemento o componente nombrado |
| `.expense-month-kpis` | Presentación del elemento o componente nombrado |
| `.expense-month-kpi` | Presentación del elemento o componente nombrado |
| `.expense-month-kpi span` | Presentación del elemento o componente nombrado |
| `.expense-month-kpi b` | Presentación del elemento o componente nombrado |
| `.expense-month-kpi.total` | Presentación del elemento o componente nombrado |
| `.expense-month-kpi.total b, .expense-filter-subtotal b` | Presentación del elemento o componente nombrado |
| `.expense-category-groups` | Presentación del elemento o componente nombrado |
| `.expense-category-groups details` | Presentación del elemento o componente nombrado |
| `.expense-category-groups summary` | Presentación del elemento o componente nombrado |
| `.expense-category-groups .kv` | Presentación del elemento o componente nombrado |
| `.expense-filter-subtotal` | Presentación del elemento o componente nombrado |
| `.expense-filter-subtotal b` | Presentación del elemento o componente nombrado |
| `.summary-detail` | Presentación del elemento o componente nombrado |
| `.summary-detail.positive` | Presentación del elemento o componente nombrado |
| `.summary-detail.highlight` | Presentación del elemento o componente nombrado |
| `.summary-expenses .num, .expense-breakdown` | Presentación del elemento o componente nombrado |
| `.expense-breakdown` | Presentación del elemento o componente nombrado |
| `.expense-breakdown > div` | Presentación del elemento o componente nombrado |
| `.expense-breakdown b` | Presentación del elemento o componente nombrado |
| `.summary-link` | Presentación del elemento o componente nombrado |
| `.maintenance-summary > h2` | Presentación del elemento o componente nombrado |
| `.maintenance-grid` | Presentación del elemento o componente nombrado |
| `.maintenance-tile` | Presentación del elemento o componente nombrado |
| `.maintenance-tile h3` | Presentación del elemento o componente nombrado |
| `.maintenance-tile strong` | Presentación del elemento o componente nombrado |
| `.maintenance-tile span, .maintenance-tile small` | Presentación del elemento o componente nombrado |
| `.maintenance-tile small b` | Presentación del elemento o componente nombrado |
| `.journey-filters` | Presentación del elemento o componente nombrado |
| `.journey-filters > div` | Presentación del elemento o componente nombrado |
| `.journey-filters button` | Presentación del elemento o componente nombrado |
| `.journey-summary` | Presentación del elemento o componente nombrado |
| `.journey-summary b` | Presentación del elemento o componente nombrado |
| `.journey-table-wrap` | Presentación del elemento o componente nombrado |
| `.journey-table-wrap table` | Presentación del elemento o componente nombrado |
| `.home-summary .summary-tile:last-child:nth-child(odd)` | Estado de interacción, accesibilidad o detalle visual |
| `.home-summary .summary-tile:last-child:nth-child(odd) .num` | Estado de interacción, accesibilidad o detalle visual |
| `.home-dashboard-actions` | Presentación del elemento o componente nombrado |
| `.home-dashboard-actions > button` | Presentación del elemento o componente nombrado |
| `.operating-table` | Presentación del elemento o componente nombrado |
| `.operating-table th:first-child, .operating-table td:first-child` | Estado de interacción, accesibilidad o detalle visual |
| `.operating-table th:not(:first-child), .operating-table td:not(:first-child)` | Estado de interacción, accesibilidad o detalle visual |
| `.budget-month-controls` | Presentación del elemento o componente nombrado |
| `.budget-month-controls input, .budget-month-controls button` | Presentación del elemento o componente nombrado |
| `.budget-month-controls button` | Presentación del elemento o componente nombrado |
| `.budget-kpis` | Presentación del elemento o componente nombrado |
| `.budget-kpi` | Presentación del elemento o componente nombrado |
| `.budget-kpi span` | Presentación del elemento o componente nombrado |
| `.budget-kpi b` | Presentación del elemento o componente nombrado |
| `.budget-projection` | Presentación del elemento o componente nombrado |
| `.budget-projection h3, .budget-bank-balance h3` | Presentación del elemento o componente nombrado |
| `.budget-goals` | Presentación del elemento o componente nombrado |
| `.budget-goals > summary` | Presentación del elemento o componente nombrado |
| `.budget-goals > summary h3` | Presentación del elemento o componente nombrado |
| `.budget-goal-fields` | Presentación del elemento o componente nombrado |
| `.budget-goal-fields label` | Presentación del elemento o componente nombrado |
| `.budget-goal-fields input` | Presentación del elemento o componente nombrado |
| `.budget-goal-fields button` | Presentación del elemento o componente nombrado |
| `.configure-budget-button` | Presentación del elemento o componente nombrado |
| `.budget-bank-balance` | Presentación del elemento o componente nombrado |
| `.mast-brand` | Presentación del elemento o componente nombrado |
| `.mast-actions` | Presentación del elemento o componente nombrado |
| `.mast-actions #today` | Presentación del elemento o componente nombrado |
| `.mast-actions .mast-action` | Presentación del elemento o componente nombrado |
| `.mast-actions .mast-action:hover, .mast-actions .mast-action:focus-visible` | Estado de interacción, accesibilidad o detalle visual |
| `.mast-actions .profile-menu` | Presentación del elemento o componente nombrado |
| `.mast-actions .profile-menu > summary` | Presentación del elemento o componente nombrado |
| `.profile-popover input[type="file"]` | Presentación del elemento o componente nombrado |
| `.sec-tab, .card, .row, .actions, .home-summary` | Presentación del elemento o componente nombrado |
| `.tbl, .operating-table-wrap, .journey-table-wrap` | Presentación del elemento o componente nombrado |
| `.close-totals > :last-child` | Estado de interacción, accesibilidad o detalle visual |
| `.operating-table th, .operating-table td` | Presentación del elemento o componente nombrado |
| `.home-summary .summary-tile h3` | Presentación del elemento o componente nombrado |
| `.home-dashboard-actions > button, .home-dashboard-actions > button.sec` | Presentación del elemento o componente nombrado |
| `.home-dashboard-actions > button:hover, .home-dashboard-actions > button:focus-visible` | Estado de interacción, accesibilidad o detalle visual |
| `.home-action-icon` | Presentación del elemento o componente nombrado |
| `.payment-week-tabs` | Presentación del elemento o componente nombrado |
| `.payment-week-tabs > button` | Presentación del elemento o componente nombrado |
| `.payment-week-tabs > button.active` | Presentación del elemento o componente nombrado |
| `.payment-period-range` | Presentación del elemento o componente nombrado |
| `.payment-week` | Presentación del elemento o componente nombrado |
| `.payment-week-heading` | Presentación del elemento o componente nombrado |
| `.payment-week-heading strong` | Presentación del elemento o componente nombrado |
| `.payment-week-empty` | Presentación del elemento o componente nombrado |
| `.balance-hero .balance-label` | Presentación del elemento o componente nombrado |
| `.balance-hero .balance-value` | Presentación del elemento o componente nombrado |
| `.balance-hero .balance-total .balance-value` | Presentación del elemento o componente nombrado |
| `.balance-hero .balance-total .balance-value.neg` | Presentación del elemento o componente nombrado |
| `.balance-hero .balance-operator` | Presentación del elemento o componente nombrado |
| `.settings-subheading` | Presentación del elemento o componente nombrado |
| `#t-set.settings-overlay` | Presentación del elemento o componente nombrado |
| `#t-set.settings-overlay > .profile-subview-close` | Presentación del elemento o componente nombrado |
| `#t-set.settings-overlay > details.card` | Presentación del elemento o componente nombrado |
| `#t-set.settings-overlay > details.card:last-child` | Estado de interacción, accesibilidad o detalle visual |
| `#t-set.settings-overlay > details.card > summary` | Presentación del elemento o componente nombrado |
| `#t-set.settings-overlay > details.card > summary h2` | Presentación del elemento o componente nombrado |
| `#t-set.settings-overlay > details.card[open] > .accordion-body` | Presentación del elemento o componente nombrado |
| `#t-set.settings-overlay .settings-subheading` | Presentación del elemento o componente nombrado |
| `#t-ini .home-summary .hero.balance-hero` | Presentación del elemento o componente nombrado |
| `#t-ini .home-summary .hero.balance-hero .balance-part` | Presentación del elemento o componente nombrado |
| `#t-ini .home-summary .hero.balance-hero .balance-label` | Presentación del elemento o componente nombrado |
| `#t-ini .home-summary .hero.balance-hero .balance-value` | Presentación del elemento o componente nombrado |
| `#t-ini .home-summary .hero.balance-hero .balance-operator` | Presentación del elemento o componente nombrado |
| `.x` | Presentación del elemento o componente nombrado |
| `.journey-save-note` | Presentación del elemento o componente nombrado |
| `#personal-categories` | Presentación del elemento o componente nombrado |
| `button:disabled` | Estado de interacción, accesibilidad o detalle visual |
| `summary:focus-visible` | Estado de interacción, accesibilidad o detalle visual |
| `#t-mot` | Presentación del elemento o componente nombrado |
| `#t-mot > details.card.accordion` | Presentación del elemento o componente nombrado |
| `#t-mot > details.card.accordion > summary` | Presentación del elemento o componente nombrado |
| `#t-mot > details.card.accordion > summary h2` | Presentación del elemento o componente nombrado |
| `#t-mot > details.card.accordion > summary::after` | Estado de interacción, accesibilidad o detalle visual |
| `#t-mot > details.card.accordion > .accordion-body` | Presentación del elemento o componente nombrado |
| `#t-mot .accordion-body label` | Presentación del elemento o componente nombrado |
| `#t-mot .accordion-body small, #t-mot .accordion-body .mute` | Presentación del elemento o componente nombrado |
| `#t-mot .accordion-body .row` | Presentación del elemento o componente nombrado |
| `#t-mot .accordion-body button` | Presentación del elemento o componente nombrado |
| `#t-mot .part-editor` | Presentación del elemento o componente nombrado |
| `#t-mot .part-editor > summary` | Presentación del elemento o componente nombrado |
| `#t-mot .parts-list` | Presentación del elemento o componente nombrado |
| `#t-ini .home-summary .hero.balance-hero .home-balance-heading` | Presentación del elemento o componente nombrado |
| `#t-ini .home-summary .home-activity-heading` | Presentación del elemento o componente nombrado |
| `#t-ini .home-summary .home-activity-heading h2` | Presentación del elemento o componente nombrado |
| `#t-ini .home-summary .home-activity-heading time` | Presentación del elemento o componente nombrado |
| `#t-ini .home-summary .summary-tile, #t-ini .home-summary .home-operating-tile` | Presentación del elemento o componente nombrado |
| `#t-ini .home-summary .summary-tile h3, #t-ini .home-summary .home-operating-tile h3` | Presentación del elemento o componente nombrado |
| `#t-ini .home-summary .summary-tile .num, #t-ini .home-summary .home-operating-tile .num` | Presentación del elemento o componente nombrado |
| `#t-ini .home-summary .summary-note, #t-ini .home-summary .home-cost-label, #t-ini .home-summary .home-cost-reserve` | Presentación del elemento o componente nombrado |
| `#t-ini .home-summary .home-expense-overview > summary` | Presentación del elemento o componente nombrado |
| `#t-ini .home-summary .summary-expenses .summary-link` | Presentación del elemento o componente nombrado |
| `#t-ini .home-summary .home-operating-grid` | Presentación del elemento o componente nombrado |
| `#t-ini .home-summary .home-operating-tile` | Presentación del elemento o componente nombrado |
| `.metric-card` | Presentación del elemento o componente nombrado |
| `.budget-kpi.metric-card, .expense-month-kpi.metric-card` | Presentación del elemento o componente nombrado |
| `.budget-state.is-available` | Presentación del elemento o componente nombrado |
| `.budget-state.is-over` | Presentación del elemento o componente nombrado |
| `.budget-category-progress` | Presentación del elemento o componente nombrado |
| `.budget-category-heading` | Presentación del elemento o componente nombrado |
| `.budget-category-heading b` | Presentación del elemento o componente nombrado |
| `.budget-category-heading span` | Presentación del elemento o componente nombrado |
| `.budget-progress` | Presentación del elemento o componente nombrado |
| `.budget-progress-fill` | Presentación del elemento o componente nombrado |
| `.budget-category-progress.is-warning .budget-progress-fill` | Presentación del elemento o componente nombrado |
| `.budget-category-progress.is-over .budget-progress-fill` | Presentación del elemento o componente nombrado |
| `.budget-category-progress.is-unbudgeted .budget-progress-fill` | Presentación del elemento o componente nombrado |
| `.budget-category-status` | Presentación del elemento o componente nombrado |
| `.budget-category-progress.is-warning .budget-category-status` | Presentación del elemento o componente nombrado |
| `.budget-category-progress.is-over .budget-category-status` | Presentación del elemento o componente nombrado |
| `.budget-category-progress.is-unbudgeted .budget-category-status` | Presentación del elemento o componente nombrado |
| `.weekly-trend-card` | Presentación del elemento o componente nombrado |
| `.weekly-trend-body` | Presentación del elemento o componente nombrado |
| `.weekly-trend-range` | Presentación del elemento o componente nombrado |
| `.weekly-trend-legend` | Presentación del elemento o componente nombrado |
| `.weekly-trend-legend span` | Presentación del elemento o componente nombrado |
| `.weekly-trend-legend span::before` | Estado de interacción, accesibilidad o detalle visual |
| `.weekly-trend-legend .legend-expense::before` | Estado de interacción, accesibilidad o detalle visual |
| `.weekly-trend-legend .legend-net::before` | Estado de interacción, accesibilidad o detalle visual |
| `.weekly-trend-svg` | Presentación del elemento o componente nombrado |
| `.weekly-trend-baseline` | Presentación del elemento o componente nombrado |
| `.weekly-bar-income` | Presentación del elemento o componente nombrado |
| `.weekly-bar-expense` | Presentación del elemento o componente nombrado |
| `.weekly-bar-net` | Presentación del elemento o componente nombrado |
| `.weekly-bar-negative` | Presentación del elemento o componente nombrado |
| `.weekly-day-label` | Presentación del elemento o componente nombrado |
| `.weekly-trend-empty` | Presentación del elemento o componente nombrado |
| `.weekly-trend-note` | Presentación del elemento o componente nombrado |
| `.payment-history` | Presentación del elemento o componente nombrado |
| `.payment-history > summary` | Presentación del elemento o componente nombrado |
| `.payment-history > summary::-webkit-details-marker` | Presentación del elemento o componente nombrado |
| `.payment-history > summary::after` | Estado de interacción, accesibilidad o detalle visual |
| `.payment-history[open] > summary::after` | Estado de interacción, accesibilidad o detalle visual |
| `.payment-history > summary small` | Presentación del elemento o componente nombrado |
| `.payment-history-content` | Presentación del elemento o componente nombrado |
| `.payment-history-content > label` | Presentación del elemento o componente nombrado |
| `.payment-history-content > select` | Presentación del elemento o componente nombrado |
| `.payment-history-summary` | Presentación del elemento o componente nombrado |
| `.payment-history-month` | Presentación del elemento o componente nombrado |
| `.payment-history-month > summary` | Presentación del elemento o componente nombrado |
| `.payment-history-month > summary::-webkit-details-marker` | Presentación del elemento o componente nombrado |
| `.payment-history-month > summary::after` | Estado de interacción, accesibilidad o detalle visual |
| `.payment-history-month[open] > summary::after` | Estado de interacción, accesibilidad o detalle visual |
| `.payment-history-month > summary small` | Presentación del elemento o componente nombrado |
| `.payment-history-month-list` | Presentación del elemento o componente nombrado |
| `.payment-history-entry` | Presentación del elemento o componente nombrado |
| `.payment-history-entry-main` | Presentación del elemento o componente nombrado |
| `.payment-history-entry-heading` | Presentación del elemento o componente nombrado |
| `.payment-history-entry-heading b` | Presentación del elemento o componente nombrado |
| `.payment-history-entry-main > small` | Presentación del elemento o componente nombrado |
| `.payment-history-entry .payment-history-method` | Presentación del elemento o componente nombrado |
| `.payment-history-badge` | Presentación del elemento o componente nombrado |
| `.payment-history-entry.is-paid .payment-history-badge` | Presentación del elemento o componente nombrado |
| `.payment-history-entry.is-overdue .payment-history-badge` | Presentación del elemento o componente nombrado |
| `.payment-history-entry .payment-history-check` | Presentación del elemento o componente nombrado |
| `.payment-history-entry .payment-history-check input` | Presentación del elemento o componente nombrado |
| `.payment-history-empty` | Presentación del elemento o componente nombrado |
| `.goal-progress-strip` | Presentación del elemento o componente nombrado |
| `.goal-progress-strip[hidden]` | Presentación del elemento o componente nombrado |
| `.goal-progress-heading` | Presentación del elemento o componente nombrado |
| `.goal-progress-heading strong` | Presentación del elemento o componente nombrado |
| `.goal-progress-bar` | Presentación del elemento o componente nombrado |
| `.goal-progress-bar > span` | Presentación del elemento o componente nombrado |
| `.goal-progress-strip > small` | Presentación del elemento o componente nombrado |
| `.goal-progress-strip.is-complete` | Presentación del elemento o componente nombrado |
| `.goal-progress-strip.is-complete .goal-progress-bar > span` | Presentación del elemento o componente nombrado |
| `.goal-progress-strip.is-complete > small` | Presentación del elemento o componente nombrado |
| `.app-credit` | Presentación del elemento o componente nombrado |
| `.app-credit span + span::before` | Estado de interacción, accesibilidad o detalle visual |
| `.expense-history-search` | Presentación del elemento o componente nombrado |
| `.expense-history-search input` | Presentación del elemento o componente nombrado |
| `.vehicle-links-spaced` | Presentación del elemento o componente nombrado |
| `.payment-checkbox-label` | Presentación del elemento o componente nombrado |
| `.inline-checkbox` | Presentación del elemento o componente nombrado |
| `.add-item-row` | Presentación del elemento o componente nombrado |
| `.accent-action` | Presentación del elemento o componente nombrado |

## Inventario de funciones declaradas por módulo

Las funciones listadas son entradas nombradas. Sus callbacks anónimos pertenecen a la función/evento que los registra. `app.js` mantiene además su inventario principal arriba; los algoritmos financieros específicos se explican en la guía técnica.

### `bootstrap.js`

| Función | Línea | Responsabilidad |
| --- | ---: | --- |
| *(sin declaraciones nombradas)* | — | El archivo contiene lógica directa de inicialización o listeners de eventos. |

### `cloud.js`

| Función | Línea | Responsabilidad |
| --- | ---: | --- |
| `renderProfileMenu()` | 8 | Muestra únicamente las opciones de perfil que corresponden a una sesión válida. |
| `setCloudUI()` | 22 | Actualiza avisos, estado de sincronización y formularios según configuración/cuenta. |
| `saveSession()` | 30 | Guarda o reemplaza la sesión autenticada en almacenamiento local. |
| `authCall()` | 35 | Envía la petición de autenticación a Supabase y traduce respuestas/errores. |
| `refreshSession()` | 41 | Renueva token próximo a vencer y actualiza datos del usuario. |
| `ensureSession()` | 46 | Valida que exista una sesión activa antes de una operación privada. |
| `cloudFetch()` | 52 | Realiza llamadas autenticadas al API de Supabase. |
| `stableJson()` | 59 | Serializa el estado de forma estable para detectar cambios relevantes. |
| `connectAccount()` | 67 | Asocia la copia local con la cuenta autenticada y coordina sincronización. |
| `initPasswordRecovery()` | 103 | Lee el enlace de recuperación y abre el formulario para cambiar contraseña. |
| `resizeProfileAvatar()` | 189 | Redimensiona/comprime la foto para guardarla con un tamaño razonable. |
| `persist()` | 236 | Guarda cambios localmente y programa la sincronización remota. |
| `displayData()` | 242 | Presenta o importa datos guardados/recibidos en el estado activo. |
| `updateHeaderDate()` | 255 | Adapta el texto de fecha del encabezado al ancho de pantalla. |
| `markConflict()` | 260 | Presenta opciones para resolver diferencias entre versión local y nube. |
| `readAccount()` | 274 | Lee la versión y estado actuales de la cuenta remota. |
| `queueSave()` | 280 | Agrupa escrituras breves para sincronizar sin enviar una petición por cada tecla. |
| `synchronize()` | 287 | Envía la copia local y procesa conflictos/respuestas del servidor. |
| `restoreCloudSession()` | 314 | Restaura la sesión guardada y reinicia controles autenticados. |
| `fitAmounts()` | 336 | Reduce tipografía de importes que exceden el ancho de su tarjeta. |
| `scheduleFit()` | 351 | Programa el ajuste de importes al cambiar tamaño o contenido. |
| `clearLegacyCopies()` | 362 | Retira copias locales antiguas cuando la copia activa ya quedó guardada. |
| `downloadPortable()` | `js/cloud.js` | Incrusta CSS, JavaScript e iconos en la exportación HTML; agrega los datos solo cuando se solicita una copia con información. |

### `date-ui.js`

| Función | Línea | Responsabilidad |
| --- | ---: | --- |
| *(sin declaraciones nombradas)* | — | El archivo contiene lógica directa de inicialización o listeners de eventos. |

### `expenses.js`

| Función | Línea | Responsabilidad |
| --- | ---: | --- |
| `motoGroup()` | 4 | Clasifica una categoría de gasto como gasolina, mantenimiento u otro gasto de moto. |
| `maintenanceExpenseCategory()` | 11 | Devuelve la categoría de gasto asociada a un registro de mantenimiento. |
| `expenseRecords()` | 17 | Entrega la colección de gastos de la clase seleccionada. |
| `expenseCategories()` | 21 | Combina categorías disponibles y categorías presentes en movimientos. |
| `expenseOption()` | 25 | Construye una opción de categoría de gasto para un selector. |
| `updateCategoryBalance()` | 29 | Calcula y muestra cuánto queda del presupuesto tras los gastos anotados. |
| `refreshExpenseFields()` | 50 | Ajusta campos y categorías del formulario según tipo de gasto. |
| `renderGC()` | 62 | Actualiza el selector de categorías de gastos. |
| `clearExpenseForm()` | 105 | Limpia el formulario y cancela el modo de edición. |
| `openExpense()` | 114 | Prepara el formulario para gasto de moto o personal y abre la pantalla correspondiente. |
| `renderExpenseBreakdown()` | 134 | Suma gastos de moto, personales y comisiones y construye su desglose. |
| `renderHist()` | 159 | Filtra y dibuja historial de movimientos, incluyendo acceso a edición/eliminación. |
| `compressReceipt()` | 187 | Redimensiona una imagen de recibo y la convierte a JPEG antes de guardarla. |

### `service-worker.js`

| Función | Línea | Responsabilidad |
| --- | ---: | --- |
| *(sin declaraciones nombradas)* | — | El archivo contiene lógica directa de inicialización o listeners de eventos. |

### `wallets.js`

| Función | Línea | Responsabilidad |
| --- | ---: | --- |
| `selectWallet()` | 10 | Guarda la cuenta elegida como contexto de captura y actualiza su resumen. |
| `renderWallet()` | 23 | Dibuja cuentas, saldos, totales y acciones disponibles. |
| `refreshOpening()` | 100 | Sincroniza la apertura mensual con la cuenta/mes y saldo automático seleccionado. |


## Cómo mantener la documentación

Cuando se agregue un campo, botón o pantalla, asigna un ID estable o un atributo `data-*`, agrega el propósito en esta referencia y actualiza `GUIA_TECNICA.md`. Cuando cambie una función, actualiza su descripción y los cálculos relacionados. Al añadir un archivo de recursos, actualiza la lista `APP_FILES` y el nombre de caché en `sw.js`; así la web y la app instalada reciben la misma versión.
