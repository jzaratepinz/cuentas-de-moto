# Guía técnica de Cuentas de Moto

Esta guía describe la estructura, los flujos de interfaz, las funciones, los cálculos, la persistencia, la sincronización y los estilos de la aplicación. El código fuente vigente es la referencia final: esta documentación se debe actualizar junto con cualquier cambio de comportamiento.

## 1. Arquitectura

| Archivo | Responsabilidad |
| --- | --- |
| `index.html` | Estructura semántica de pantallas, campos, formularios, botones y puntos de montaje de vistas dinámicas. |
| `styles.css` | Estilos, variables de color, estados visuales y reglas responsive. |
| `app.js` | Estado financiero, cálculos, renderizado de módulos, jornadas, presupuesto, reportes, moto, mantenimiento y eventos principales. |
| `js/wallets.js` | Cuentas de dinero, selección y formularios de saldo. |
| `js/expenses.js` | Categorías, formularios, recibos, desglose e historial de gastos. |
| `js/date-ui.js` | Etiquetas de día de semana de los controles de fecha. |
| `js/cloud.js` | Perfil, autenticación, recuperación, sincronización, exportación y avatar. |
| `js/bootstrap.js` | Año que aparece en el copyright. |
| `js/service-worker.js` | Registro de caché offline. |
| `supabase-config.js` | URL pública del proyecto Supabase y clave publicable para solicitudes desde navegador. No admite claves secretas. |
| `supabase-schema.sql` | Tabla de cuenta, permisos RLS y procedimiento transaccional de sincronización. |
| `sw.js` | Caché offline de la PWA, activación de versión nueva y estrategia de red primero para navegación. |
| `manifest.webmanifest`, `icon-*`, `icon.svg` | Identidad, metadatos de instalación e iconos de la PWA. |
| `README.md`, `SUPABASE.md` | Instalación, publicación y configuración de la nube. |

`index.html` carga la misma lógica modular para web y PWA. La app instalada es la aplicación web servida por GitHub Pages; no hay una segunda implementación móvil. Los estilos y eventos no dependen de atributos `style`/`onclick` en el HTML. El orden de carga mantiene `app.js` antes de sus módulos dependientes.

La referencia buscable de todos los IDs/selectores, botones y formularios está en [REFERENCIA_CODIGO.md](REFERENCIA_CODIGO.md). Actualízala junto con la guía cuando agregues controles o funciones.

## 2. Navegación y pantallas

Los paneles principales son `t-ini` (Inicio), `t-mot` (Mi moto), `t-reg` (Ingresos/jornadas), `t-gas` (Gastos), `t-res` (Finanzas), `t-bud` (Presupuesto) y `t-set` (Ajustes). `showTab()` activa un panel, sincroniza navegación y encabezado y vuelve al inicio del desplazamiento. Los botones superiores de moto, presupuesto, perfil y ajustes son accesos directos; los accesos de presupuesto y ajustes se muestran según el estado de sesión definido en `renderProfileMenu()`.

Los paneles Moto, Presupuesto y Ajustes usan `<details>/<summary>` para expandir y recoger secciones sin duplicar formularios. En presupuesto y ajustes, `.profile-subview-close` cierra la vista y retorna al perfil anterior. El botón del engranaje abre o cierra la superposición de ajustes mediante `toggleSettingsOverlay()`.

## 3. Formularios y acciones

### Perfil y cuenta

`cloud-auth-form` agrupa creación de cuenta e inicio de sesión (`cloud-signup`, `cloud-login`), recuperación (`cloud-forgot`) y mensajes de estado. `profile-save-name`, `profile-avatar-input` y `profile-remove-avatar` mantienen nombre y foto. `profile-password-form` cambia la contraseña con sesión válida; `cloud-recovery-form` define la contraseña desde el enlace de recuperación. `cloud-logout` cierra sesión. `renderProfileMenu()` condiciona acciones privadas al estado autenticado. `compressReceipt()` es para recibos; `resizeProfileAvatar()` normaliza la imagen del avatar.

### Inicio y saldos

`wallet-form` registra/actualiza saldos por cuenta y `wallet-list` presenta el resultado. `opening-form` registra el saldo inicial de un mes; `opening-auto` permite usar el cierre anterior, y `opening-month` selecciona el período. `selectWallet()`, `renderWallet()` y `refreshOpening()` conectan estas vistas con el estado. `payment-plan-card` presenta una semana por selector; abre por defecto la semana actual y conserva la anterior como primera opción para consultar pagos recientes. Cada sección muestra solo pagos de esa semana y su total pendiente. `payment-history` se despliega bajo la lista semanal, agrupa las obligaciones por mes y permite filtrar todas, pagadas o pendientes. `home-goal-progress` informa la meta mínima diaria, avance bruto, porcentaje accesible, saldo faltante o excedente; se oculta si el rango activo no incluye la fecha de hoy. El historial empieza 12 meses atrás o en el mes más antiguo con registros vinculados, el que sea anterior, y avanza dos meses al futuro. `payment-plan-settings` configura días de pago. `weekly-trend-card` se despliega bajo demanda; `renderIni()` construye siete grupos diarios desde la semana ISO actual con ingresos, gastos totales y neto operativo. Los días futuros se muestran sin barras. El neto operativo conserva la definición de `calc()` y excluye gastos personales.

### Mi moto y mantenimiento

`vehicle-select` cambia la moto activa; `add-vehicle` crea otra ficha. `mfs` guarda placa, modelo, marca, cilindraje, matrícula, kilometraje y referencias de obligaciones. `edit-ob` abre el editor; `obs` guarda fecha/valor de obligación. `addM` registra mantenimiento y puede crear un gasto si está marcado `mpag`. `addP` guarda cotización de repuesto/mano de obra; `mca` agrega un componente. Los botones de historial permiten editar/borrar; el borrado requiere confirmación de segundo toque.

### Jornadas e ingresos

`f`, `km`, `h` y las filas dinámicas de `approws` forman la jornada. `addD` guarda o reemplaza la jornada de la fecha; `journey-from`, `journey-to` y `journey-clear` filtran `histI`. `updateJourneySaveState()` cambia el texto del botón según exista una jornada para esa fecha. `buildDay()`, `updateDayValue()` y `loadDay()` calculan y restauran los importes.

### Gastos

`gt`, `gf`, `gc` y `gv` recogen tipo, fecha, categoría y valor; `expense-note` y `expense-receipt` son opcionales. `addG` guarda, `cancel-expense` abandona una edición, y `edit-categories` abre administración de categorías. `gft`, `gfm`, `gfc` y `expense-search` filtran el historial (`hist`) por tipo, mes, categoría y texto de categoría, observación o valor. El cajón accesible `expense-history-drawer` despliega el formulario responsive con filtros, desglose mensual y movimientos registrados. `renderGC()`, `refreshExpenseFields()`, `updateCategoryBalance()` y `renderHist()` actualizan los selectores, presupuesto restante e historial.

### Finanzas y filtros

`chips` selecciona Hoy, Semana, Este mes, Mes anterior o Rango; `fc1`/`fc2` fijan límites personalizados. Inicio usa `ichips`/`ic1`/`ic2`. `renderRes()`, `renderIni()` y `renderIni2()` generan totales, costos, comparativos y desglose por app. En Inicio, el neto operativo ocupa la tarjeta central y la jornada, gasolina y mantenimiento comparten una segunda fila de tarjetas compactas. Los gastos se despliegan desde un único control. `renderExpenseBreakdown()` muestra gastos mensuales de moto, personales, comisiones y total, además del subtotal filtrado y categorías desplegables. `renderWeekdayProfit()` organiza el resultado por día de la semana.

### Presupuesto

`bm` selecciona el mes, `personal-expense` navega al registro de gasto personal, `configure-budget` abre configuración, `bnew`/`badd` agregan categorías y `saveB` guarda cambios. Los campos por categoría guardan monto mensual y día de pago. `renderBud()`, `buildBud()`, `applyBud()` y `saveBudgetCategories()` calculan, construyen y persisten los cambios. Las metas mínima/máxima por km y por hora, `goal-work-days` (días laborales mensuales, inicialmente 20) y los parámetros de jornada alimentan el cálculo de meta diaria. La proyección calcula kilómetros mínimos como gastos fijos del presupuesto por jornada dividido por el aporte neto estimado por km (tarifa mínima menos comisión, gasolina y mantenimiento); la meta mínima diaria se ajusta a esos kilómetros o a la meta por hora, si esta exige más. Al guardar, los días se escriben también en `S.s.dias`, valor compartido con Ajustes, costos diarios y obligaciones. En el resumen, la tercera tarjeta cambia entre “Por gastar” y “Excedido” según la diferencia real entre presupuesto y gasto. `bbars` muestra avance por categoría y restante: verde hasta 79 %, ámbar desde 80 % hasta el límite, rojo por encima del presupuesto y gris cuando no hay monto asignado.

### Ajustes, datos y respaldos

`sg`, `sk`, `sm`, `sf`, `sd`, `smeta` configuran combustible, eficiencia, mantenimiento, costos fijos adicionales de moto, días de trabajo y meta por km. El valor inicial de `sf` es $0; la proyección de meta diaria toma los gastos fijos de la suma de categorías del presupuesto personal, evitando sumar aparte los $1.200.000 anteriores de la moto. `sgm`, `smm`, `sfm` eligen los modos de cálculo; `comis` configura comisión por aplicación. `saveS` guarda ajustes; `apn`/`apa` agregan una app y `apl` administra apps. `moto-categories`/`gcn`/`gca` administran categorías de moto.

En respaldos, `export-full` descarga un HTML portable con datos, `export-empty` uno vacío, `exp` copia JSON, `csv` copia movimientos en CSV, `bk` copia el respaldo automático anterior, `imp`/`impb` restauran tras doble confirmación y `reset-data` borra los datos locales tras confirmación. `downloadPortable()` incrusta CSS, JavaScript e iconos para que el HTML exportado sea autónomo; solo incluye registros personales cuando se solicita la copia con datos. `copyT()` copia texto y recurre al campo de importación si el portapapeles falla.

## 4. Catálogo de funciones

### Estado, normalización y utilidades (`app.js`)

- `vehicleCopy`, `vehicleSnapshot`, `storeActiveVehicle`, `restoreActiveVehicle`, `ensureVehicles`, `renderVehicles`: clonan, guardan, restauran y presentan estado aislado por moto.
- `save`, `$`: preparan persistencia y acceso breve a elementos por ID.
- `cop`, `moneyField`, `money`, `num`, `iso`, `uid`, `cn`, `dmy`, `fd`: formato de pesos, lectura numérica, fechas e identificadores.
- `msg`: anuncia mensajes temporales accesibles; `esc`: escapa texto antes de insertarlo como HTML; `row`: genera una fila de etiqueta/valor.
- `currentWeek`, `updateWeekLabels`: calculan la semana ISO y actualizan sus etiquetas.
- `fix`: aplica migraciones de versión y valores predeterminados, elimina extras/km huérfanos sin jornada y asegura estructura de motos. La migración `v7` fija los gastos adicionales de moto en $0 y los días laborales en 20; `settingsMigrated` guarda el cambio y lo envía a sincronización.
- `all`: recalcula y vuelve a renderizar los módulos que dependen del estado.

### Cálculos y renderizado general (`app.js`)

- `rng`, `range`, `bump`: convierten filtros de período a límites y mantienen el kilometraje máximo.
- `calc`: consolida ingresos, comisiones, kilómetros, horas, gasolina, mantenimiento, gastos, costos fijos, obligaciones prorrateadas y saldo disponible para el período. El saldo mensual disponible se calcula con el saldo de apertura más el movimiento efectivo registrado (ingresos menos comisiones y gastos registrados); el neto operativo descuenta comisiones y costos de moto (gasolina, mantenimiento, gastos de moto y fijos) y no descuenta gastos personales. El Inicio hace visible la diferencia entre ambas lecturas y muestra el período seleccionado. `cashMovement` calcula el movimiento de efectivo registrado para el saldo inicial; no equivale a utilidad contable.
- `openingBalance`: deriva el saldo de apertura de un mes desde el último saldo inicial guardado y los movimientos posteriores.
- `renderSet`: presenta ajustes guardados y costo variable por km.
- `renderRes`, `renderIni`, `renderIni2`, `evo`, `renderWeekdayProfit`, `renderJ`, `renderAx`: producen vistas y métricas de resultados, inicio, evolución, jornadas, apps y extras. `evo()` genera la serie gráfica reciente; `renderIni()` también llena `home-week-trend` con la semana ISO vigente y el saldo neto negativo se dibuja bajo la línea base; `renderIni2()` actualiza el desglose por aplicación.
- `renderBud`, `buildBud`, `applyBud`, `saveBudgetCategories`: resumen, edición y persistencia del presupuesto personal.
- `bindDateRange`: mantiene coherentes las fechas de un rango; su función interna `update` ajusta el límite opuesto cuando es necesario.
- `renderGC`, `renderHist`: coordinan categorías e historial de gastos desde la capa compartida con `index.html`.

### Moto, obligaciones y repuestos (`app.js`)

- `renderMoto`, `renderMoto2`: cargan ficha, catálogos e historial de la moto.
- `reserveLine`, `nextM`, `alerts`: estiman reservas y alertas próximas por kilometraje/fecha para mantenimientos y documentos.
- `getCom`, `renderCom`, `syncApps`: leen/presentan comisiones y unifican aplicaciones predeterminadas y personalizadas.
- `cnt`, `comps`, `ivOf`: cuentan registros, construyen el catálogo de componentes y consultan intervalos de mantenimiento.
- `copyT`, `cdel`: copian texto con fallback y exigen una segunda acción para borrar.
- `closeSettingsOverlay`, `toggleSettingsOverlay`, `showTab`, `setTtl`: controlan overlay, navegación y título.
- `partDescription`, `quoteRange`, `renderParts`, `loadPartQuote`: muestran cotizaciones y completan precios sugeridos.
- `dailyGoalProjection`: calcula una sola proyección meta diaria para Presupuesto e Inicio, con aporte neto por kilómetro, comisión, combustible, mantenimiento y costos fijos mensuales del presupuesto. `paymentDate`, `paymentState`, `remainingBudgetPayment`, `renderPaymentPlan`, `renderPaymentHistory`: calculan vencimientos y saldo pendiente por categoría y mes, presentan la semana elegida y construyen el historial mensual. `paymentState` considera pagado un mes marcado en `S.b.paidOutside` o cuando los gastos de esa categoría alcanzan su presupuesto. Al marcarlo manualmente, `updatePaymentStatus()` registra como gasto presupuestario el saldo restante de la categoría, con el vencimiento programado y un `expenseId` de vínculo; al desmarcar, elimina solo ese gasto automático y vuelve a renderizar los módulos con `all()`. Gastos previos de la categoría se descuentan antes de crear el ajuste. El estado manual solo guarda categoría y mes, sin fecha efectiva ni comprobante.
- `entry`, `amountShare`, `projectedValue`: construyen registros auxiliares, distribuyen importes y calculan valores proyectados de obligaciones.
- `addYearsISO`, `obligationDate`, `soatReference`, `taxReference`, `oblList`, `oblAlerts`, `obligationLabel`, `loadOb`, `renderOb`, `toggleObEditor`: referencias, edición, carga e historial de obligaciones.

### Jornada y fechas (`app.js`)

- `buildDay`, `updateDayValue`, `updateJourneySaveState`, `loadDay`: generan entradas por app, suman la jornada y manejan su guardado/edición.
- `weekdayIndex`, `updateDateWeekday`, `setupDateWeekdays`, `refreshDateWeekdays`: calculan y actualizan etiquetas de día de semana.
- `renderAx`, `syncApps`: renderizan ingresos extraordinarios y mantienen el catálogo de apps.

### Interfaz, cuenta y nube (`index.html`)

- `selectWallet`, `renderWallet`, `refreshOpening`: selección de cuenta y saldos de apertura.
- `motoGroup`, `maintenanceExpenseCategory`, `expenseRecords`, `expenseCategories`, `expenseOption`, `updateCategoryBalance`, `refreshExpenseFields`, `renderGC`: clasificación de gastos y selectores.
- `clearExpenseForm`, `openExpense`, `renderHist`, `compressReceipt`: limpiar/editar historial y reducir recibos en JPEG para almacenarlos con menor tamaño.
- `renderProfileMenu`, `setCloudUI`: visibilidad del perfil y estado de sesión.
- `saveSession`, `authCall`, `refreshSession`, `ensureSession`, `cloudFetch`, `connectAccount`, `initPasswordRecovery`: autenticación, renovación, peticiones y asociación segura de la copia local a una cuenta.
- `stableJson`: serializa estado de manera estable para detectar cambios reales sin comparar propiedades volátiles opcionales.
- `persist`, `displayData`: guardado local primero y presentación de una copia importada/remota.
- `markConflict`, `readAccount`, `queueSave`, `synchronize`, `restoreCloudSession`: control de conflictos optimista por versión, lectura remota, guardado diferido y restauración de sesión.
- `resizeProfileAvatar`: escala avatar a dimensiones/tamaño adecuados; `updateHeaderDate`: muestra fecha compacta en móvil y completa en pantalla ancha.
- `fitAmounts`, `scheduleFit`: adapta importes extensos al ancho disponible.
- `clearLegacyCopies`: elimina copias antiguas después de comprobar la nueva persistencia.
- `downloadPortable`: genera documento HTML autónomo con CSS, JavaScript e iconos; incluye los datos solo si la persona elige exportarlos.
- `walletAccounts`: devuelve la lista de cuentas con tolerancia a datos faltantes.

Los módulos JavaScript enlazan los controles con las funciones mediante eventos `onclick`, `onchange`, `input`, `submit`, delegación por `data-*` y eventos de documento. Las funciones de renderizado producen presentación; las funciones `save*`, `persist`, `queueSave` y `synchronize` escriben datos. Los `aria-live`/`role=status` comunican el resultado sin depender solo del color.

## 5. Variantes de cálculo y filtros

| Ajuste | Opciones | Efecto |
| --- | --- | --- |
| Período de reportes | Hoy, semana actual, mes actual, mes anterior, rango personalizado; el cálculo también admite últimos 30 días | Define las fechas incluidas en `calc()`. |
| Gasolina (`gmode`) | `calc` / `real` | Calcula con km, km/galón y precio del galón; o suma gastos reales de gasolina. |
| Mantenimiento (`mmode`) | `calc` / `real` | Calcula desgaste por km; o suma los gastos reales clasificados como mantenimiento. |
| Fijos (`fmode`) | `calc` / `real` | Prorratea fijo mensual por días trabajados; o suma los fijos registrados. |
| Comisión | Porcentaje / fijo por día por app | Descuenta comisión proporcional al ingreso o valor fijo una vez por app/fecha. |
| Cuenta | Local / sincronizada | Siempre persiste primero en navegador; la cuenta sincronizada añade copia remota. |
| Conflicto de sincronización | Local / nube | Si la versión cambió remotamente, no sobrescribe silenciosamente: solicita elegir copia. |
| Exportación | HTML con datos / HTML vacío / JSON / CSV | Copia datos portable, plantilla sin registros o texto de respaldo/movimientos. |

## 6. Persistencia e indexación

El estado agregado está en `S` y se almacena en `localStorage` bajo `cuentasmoto1` (la copia portable usa un prefijo propio). Claves auxiliares: `cuentasmoto1_bak` (respaldo local), `_cloud` (caché/versionado y marca de cambios pendientes), `_auth` (sesión tokenizada por Supabase), `_owner` (ID de usuario vinculado), `_recovery` (sesión temporal de recuperación). El código migra el prefijo portable antiguo si faltan claves nuevas.

No existe un motor de búsqueda/indexación textual ni índices locales dedicados. Las búsquedas de registros usan arreglos/objetos del estado (`S.d`, `S.g`, `S.b.e`, `S.m`) y filtros por fecha/categoría. El único índice de base de datos explícito es la clave primaria `cuentas.id`, que indexa el UUID del usuario. No se deben añadir índices para campos JSONB sin un patrón de consulta medido que los necesite.

## 7. Sincronización y consultas Supabase

`public.cuentas` almacena una fila por usuario: `id` UUID de `auth.users`, `version` para control concurrente, `data` JSONB con el estado y `updated_at`. La clave primaria indexa `id`. RLS exige `(select auth.uid()) = id` en lectura, inserción y actualización; `anon` y `public` no tienen acceso a la tabla. La eliminación de una cuenta Auth borra su fila por `on delete cascade`.

| Solicitud | Propósito |
| --- | --- |
| `POST /auth/v1/signup` | Crear usuario con correo/contraseña. |
| `POST /auth/v1/token?grant_type=password` | Iniciar sesión. |
| `POST /auth/v1/token?grant_type=refresh_token` | Renovar sesión vencida. |
| `POST /auth/v1/recover?redirect_to=…` | Solicitar enlace de recuperación. |
| `GET /auth/v1/user` | Confirmar usuario/sesión y recuperar metadatos. |
| `PUT /auth/v1/user` | Actualizar contraseña o metadatos de perfil. |
| `POST /auth/v1/logout` | Cerrar sesión remota. |
| `GET /rest/v1/cuentas?id=eq.<uid>&select=version,data&limit=1` | Leer solo la fila de la cuenta autenticada. |
| `POST /rest/v1/rpc/sync_cuenta` con `{p_version,p_data}` | Guardar snapshot si la versión coincide; devuelve la nueva versión. |

`sync_cuenta` verifica autenticación, serializa escrituras con bloqueo asesor por usuario, bloquea la fila (`FOR UPDATE`) y rechaza versiones viejas con SQLSTATE `40001`. La primera escritura requiere versión 0 y crea la versión 1; las siguientes incrementan en uno. Esto evita perder en silencio cambios hechos desde otro dispositivo. La app muestra el conflicto y permite seleccionar la copia que se conservará.

`cloudFetch()` añade la clave publicable y el token bearer. La clave del navegador no concede acceso por sí sola: autenticación y RLS son los límites de cada cuenta. La clave publicable está configurada en `supabase-config.js`; no exponer claves `secret` o `service_role`.

`app-credit` muestra el año actual y atribuye el diseño y desarrollo a Jhon Zarate en la web y la PWA. El pie no depende de la cuenta iniciada ni guarda datos personales.

## 8. Sistema visual y colores

Los tokens se declaran en `:root` para el tema claro y se sobrescriben en el selector del tema oscuro. Los usos más específicos (hero, resúmenes, importes negativos, navegación y fondos de paneles) se declaran junto a los estilos de componente en `index.html`.

| Token / color | Claro | Oscuro | Uso |
| --- | --- | --- | --- |
| `--bg` | `#eef2f4` | `#0f1720` | Fondo de página. |
| `--card` | `#ffffff` | `#18232e` | Tarjetas y formularios. |
| `--ink` | `#14202b` | `#e8eef3` | Texto principal. |
| `--mute` | `#5d6b78` | `#93a3b1` | Ayuda, etiquetas secundarias y metadatos. |
| `--line` | `#d5dde3` | `#2b3947` | Bordes y divisiones. |
| `--acc` | `#1b4fd8` | `#6b93ff` | Acción principal, enlace y selección. |
| `--accink` | `#ffffff` | `#0b1220` | Texto sobre acción primaria. |
| `--pos` | `#0b7d56` | `#3ecf9a` | Ingreso, positivo y resultado favorable. |
| `--neg` | `#c23b2e` | `#ff7d6e` | Negativo, exceso o acción destructiva. |

El resumen de saldo usa azul (degradado de `#10264f` a `#1a4b96`) y verde claro para importe disponible positivo; el disponible negativo usa rojo `#ff8178`. Gasolina puede resaltarse en amarillo `#f4c84b`. El estado activo de navegación usa el color de acento; los botones secundarios usan borde `--line`, texto `--acc` y fondo de tarjeta. Las tarjetas numéricas de Inicio (`metric-card`), Presupuesto (`budget-kpi`) y el resumen mensual de Gastos (`expense-month-kpi`) comparten borde, fondo azul tenue y cifras tabulares. En presupuesto, verde `--pos` indica dinero disponible; ámbar `#e8a72e` indica que se ha consumido al menos el 80 %; rojo `--neg` indica exceso; `--mute` gris identifica una categoría sin monto programado. La gráfica semanal usa `--acc` azul para ingresos, ámbar para gastos, `--pos` verde para neto positivo y `--neg` rojo bajo la línea base para neto negativo. Las etiquetas también expresan cada estado para no depender solo del color. El progreso de meta usa `--acc` azul antes de cumplirla y `--pos` verde al alcanzarla; el fondo restante es `--line` y el texto secundario usa `--mute`. Los estilos de botones y paneles se encuentran repartidos en bloques CSS por componente y media queries; las últimas reglas específicas pueden sobrescribir reglas anteriores. Por ello, al cambiar un componente se debe revisar su regla base y sus reglas responsive en el mismo archivo.

## 9. Criterios de mantenimiento y auditoría

- Mantener una única definición por función global; helpers repetidos dificultan saber cuál está activa.
- Mantener un ID único por elemento y un `type` explícito en todos los botones.
- Dar nombre accesible a cada campo mediante `<label>`, `aria-label` o `aria-labelledby`; no depender solo del placeholder.
- Conservar la persistencia local primero y la sincronización remota con control de versión.
- Mantener web y PWA sobre los mismos archivos; al cambiar los recursos, subir la versión de caché en `sw.js` y la referencia versionada de `app.js` en `index.html`.
- Después de una edición, validar sintaxis JS, módulos externos, consistencia de IDs, botones, diferencias Git y respuesta publicada. La comprobación estática no sustituye una prueba manual de inicio de sesión ni de uso en iPhone.


