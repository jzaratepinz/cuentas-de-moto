# Cuentas de Moto

Aplicación web progresiva (PWA) para registrar ingresos, gastos, finanzas personales y mantenimiento de motocicletas. La ficha admite cualquier marca, línea, cilindraje, año de modelo y fecha de matrícula.

Consulta la [guía técnica](docs/GUIA_TECNICA.md) para conocer formularios, botones, funciones, cálculos, sincronización, almacenamiento y colores del sistema.

La [referencia completa del código](docs/REFERENCIA_CODIGO.md) cataloga selectores, botones, formularios, funciones y módulos por archivo.

Consulta también la [auditoría de mejoras](docs/AUDITORIA_MEJORAS.md), con la comparación visual, la revisión por módulo y los cambios aplicados.

Para consultar pagos marcados, pendientes y vencidos, sigue la [guía de pagos](docs/HISTORIA_USUARIO_PAGOS.md).

## Instalar en iPhone

1. Abre la URL publicada en Safari.
2. Toca **Compartir → Añadir a pantalla de inicio**.
3. Abre la app desde el icono. Después de la primera carga, sus archivos principales quedan disponibles sin conexión.

## Datos y privacidad

Los registros se guardan primero en el almacenamiento local del navegador. Para sincronizarlos entre dispositivos, configura Supabase siguiendo [SUPABASE.md](SUPABASE.md) y entra con la misma cuenta en cada dispositivo. La clave `publishable` es apta para la app web; las políticas RLS protegen los datos de cada cuenta. Nunca incluyas una clave `secret` o `service_role`. Haz copias desde **Ajustes (⚙️, arriba a la derecha)**. El código es público; los registros personales no se guardan en GitHub.

## Obligaciones vehiculares

La tarifa SOAT de 2026 se estima por cilindraje. La fecha inicial de tecnomecánica se calcula a partir de la matrícula y el usuario puede registrar el vencimiento exacto consultado en RUNT. El impuesto se estima con el avalúo oficial y la tarifa que indique Hacienda. Precios de CDA y seguros voluntarios se ingresan manualmente.

## Publicar con GitHub Pages

En el repositorio, abre **Settings → Pages**, selecciona **Deploy from a branch**, elige `main` y la carpeta `/ (root)`, y guarda. Espera a que GitHub muestre la URL publicada; luego ábrela en Safari.

## Sincronización entre dispositivos

La pantalla **Ajustes (⚙️, arriba a la derecha) → Sincronizar mis datos** permite crear una cuenta y sincronizar registros. Antes de usarla, crea un proyecto de Supabase, ejecuta `supabase-schema.sql`, y coloca el Project URL y la clave pública `anon` en `supabase-config.js`. La app conserva los datos locales y pide resolver cualquier diferencia entre copias.

## Revisión v80: respaldos, guardado y dashboard

- **Ajustes → Descargar respaldo JSON** crea un archivo privado restaurable. La restauración valida la copia antes de reemplazar datos y guarda una copia local previa por cuenta. CSV es un informe de consulta. No compartas copias HTML sin datos exportadas con una versión anterior.
- **HTML sin datos** se construye con una plantilla estática, no con la página que muestra tus movimientos. **HTML con mis datos** incluye registros privados. En las copias portables se desactiva la cuenta en la nube.
- Los datos de invitado y de cada cuenta se muestran por separado. La app conserva copias locales; esto no equivale a cifrar datos en un dispositivo compartido. Las diferencias con la nube requieren elegir una copia. El guardado local y la confirmación en la nube son estados distintos.
- Las jornadas nuevas guardan la comisión que resulta de la tarifa configurada al guardarlas. Las comisiones anteriores no conocidas siguen siendo estimaciones. El resumen diario y los reportes usan la misma fórmula; caja y reserva estimada permanecen separadas.
- Los pagos marcados ahora conservan vencimiento, fecha efectiva, importe registrado y vínculo al movimiento. Los ajustes manuales anteriores no se rellenan con una fecha inventada. Para planes anteriores sin fecha inicial se toma como inicio el mes de la migración, conservando los pagos manuales de meses anteriores.
- El mantenimiento usa fechas de calendario con ajuste a fin de mes. Añadir una foto al gasto solo dispara un guardado. El selector permite elegir foto o cámara según el dispositivo.
- El service worker almacena el conjunto estático, no información de cuentas, y no fuerza abrir de nuevo la página cuando se actualiza.

### Validación local

Los tests usan registros ficticios y bloquean el tráfico ajeno al servidor de prueba. Ejecutar con Node y Playwright:
\`CHROMIUM_PATH=/ruta/a/chromium node tests/browser.cjs\`. El esquema de Supabase y los registros reales no se modifican.

### Caja v82: iconos y correcciones de la auditoría
- **Iconos:** atributo semántico `data-icon` en controles y una sola biblioteca de pictogramas en `audit-design.css`. El texto sigue siendo el nombre accesible; los botones que solo muestran un icono conservan `aria-label`.
- **Pagos:** `paymentMonth` indica a cuál obligación se aplica el gasto; `f` sigue siendo la fecha real para caja y movimientos. Las marcas anteriores se leen por `expenseId` sin migrar registros al abrir la app. Una marca vinculada a un gasto eliminado deja de cubrir su obligación.
- **Meta diaria:** el selector de plataforma usa su comisión fija o porcentual. El modo automático se muestra como estimación; no modifica las comisiones históricas de las jornadas.
- **Mantenimiento:** los enteros y la fecha se validan antes de guardar. El servicio y su gasto relacionado se confirman solo si se guardan juntos. Cambiar de moto limpia los borradores de mantenimiento, cotizaciones y obligaciones sin borrar datos guardados.
- **Gastos e ingresos:** el recibo se abre dentro de la app, los filtros admiten montos con miles y el guardado valida turnos traslapados o incompletos. Los saldos de apertura de copias antiguas se normalizan a números.

La prueba de regresión de interfaz cubre 320, 390 y 1280 px y usa datos de prueba sin conexión a Supabase.

### v84: arranque sin red y consistencia de Caja

- El precaché calcula las URL de recursos a partir de `RELEASE` en `sw.js`. Cuando se incrementa la versión, `index.html` debe apuntar a esa misma versión. `tests/offline.cjs` comprueba ambos y prueba recargar sin red conservando registros ficticios. Para simular la actualización: `MOTO_PREVIOUS_DIR=/ruta/a/v83 node tests/offline.cjs`.
- Al editar un pago programado, las reglas anteriores se guardan por intervalo mensual en `S.b.payRuleHistory`. Fecha real del egreso y periodo de la obligación siguen separados. Los cambios programados aplican desde el mes actual; no recalculan obligaciones anteriores.
- Si no se puede estimar una comisión, el neto proyectado queda sin cifra. Ajustes, fichas, saldos, categorías y borrados comprueban el guardado antes de confirmar.
- Los turnos empiezan en la fecha de la jornada; fin menor a inicio significa el día siguiente. El historial conserva las horas totales, no los tramos.
- Los archivos y pruebas no necesitan datos de producción. La verificación de una cuenta de nube al abrir una sesión sigue requiriendo conexión.

### v85: auditoría de Cuentas de Moto y diseño grafito

- El ingreso nuevo conserva el modo y el valor de comisión de su registro. Al corregir una jornada histórica con regla guardada se conserva esa regla; sin respaldo suficiente se solicita el valor histórico en pesos. Verifica el resumen antes de guardar.
- El presupuesto distingue Caja al día de la proyección con movimientos futuros, y la meta máxima no se muestra por debajo de la mínima. Los pagos de meses anteriores conservan fecha y periodo.
- La restauración comprueba valores numéricos, rangos y duplicados antes de confirmar un reemplazo. Las copias antiguas compatibles se normalizan al importar sin tocar el archivo original.
- Mi moto está en la barra principal. La ficha valida valores y ofrece seguir editando, descartar o guardar antes de cambiar a otra moto. Se mantiene el alcance de obligaciones, repuestos e historial por vehículo.
- Pruebas sintéticas: `node tests/browser.cjs`, `node tests/vehicle-v85.cjs`, `node tests/backup-v85.cjs` y `MOTO_PREVIOUS_DIR=/ruta/a/v84 node tests/offline.cjs`. No requieren credenciales ni tráfico al backend.

### v87: módulo de finanzas independiente

- Se separan los cálculos de periodos, caja, comisiones, metas y reservas en `js/finance.js`; se mantienen las fórmulas, los datos guardados y la interfaz.
- Las pruebas puras se ejecutan con `node --test tests/finance-unit.cjs`. Las pruebas de navegador y de actualización sin conexión verifican las exportaciones HTML y la caché estática.

### Avisos de pago en iPhone (opcional)

Diseño, activación en staging y pruebas: [Avisos de pago](docs/AVISOS-DE-PAGO.md). La función no se activa hasta configurar el envío y dar permiso desde la app instalada.

### Mi operación diaria (v102)
Desde Inicio → Mi operación diaria, el filtro de Resultados gobierna el libro diario. Los costos pagados salen del registro de gastos de moto (no del historial de mantenimiento ni del presupuesto personal). El promedio divide los costes registrados del período entre fechas trabajadas, y el detalle también muestra fechas con gastos sin jornada.

La simulación parte de una meta editable de 150.000 COP. Pondera ingresos y comisiones históricos de jornadas con kilómetros de los últimos 30 días. A la contribución por km le resta combustible (precio del galón ÷ km por galón) y reserva de mantenimiento configurada; divide la meta más parqueadero y otros costos por esa contribución y redondea hacia arriba. El tiempo es estimado con días que también tienen horas. Los costos pagados y la reserva se muestran en vistas separadas; el simulador no guarda movimientos ni toma valores de Nufri. La meta no se estima con una reserva por km de mantenimiento sin configurar o igual a cero. Parqueadero y otros costos requieren un promedio histórico de pagos o un importe introducido por el usuario (incluido 0 si no paga); un campo vacío sin pagos registrados nunca equivale a cero.

**Cuánto apartar hoy (v103).** Usa la fecha civil de Bogotá y los kilómetros de la jornada de hoy. Gasolina y mantenimiento se calculan con los valores por kilómetro de Ajustes. Parqueadero toma el importe indicado, el promedio de días trabajados anteriores de la muestra, o el pago de hoy si es el único dato. Solo añade lo que falte después de los pagos registrados de cada rubro. Si falta un dato, el total y el saldo son parciales. Es una sugerencia y no guarda gastos ni modifica el saldo de caja.

### Cambiar el intervalo de aceite de un servicio ya registrado

En **Ajustes → Mi moto → Cambio de aceite → Editar intervalo**, cambia los km y los meses opcionales desde la última fecha/lectura registrada. La vista previa calcula el próximo odómetro y la fecha máxima antes de guardar. No se crea un mantenimiento ni un gasto, ni se toca la lectura del odómetro. Cada vehículo conserva su propio servicio y sus intervalos; el valor queda también como predeterminado para su próximo registro. Los meses en blanco o cero eliminan el límite de calendario. Los avisos de calendario se muestran en la app; las notificaciones push de aceite continúan siendo por km, con los datos sincronizados.

La función Edge `payment-reminders` incluye una mejora opcional de deduplicación de push: cuando se modifica el intervalo de km del servicio vigente, el ciclo de ese intervalo se puede notificar una vez por etapa; regresar al intervalo anterior conserva la deduplicación. Se mantiene el hash de los servicios sin editar y no se reactivan avisos por cambios exclusivos de meses. La proyección SQL existente ya pasa el campo `iv` completo del componente aceite, por lo que no hace falta migración. Para evitar algún aviso duplicado si se modifica el intervalo entre ambos despliegues, actualizar primero esa función Edge (no se necesita cambiar tablas ni configurar nuevas suscripciones). Si solamente se publica el frontend, el cálculo y los avisos que aún no se han enviado toman el nuevo intervalo después de sincronizar, pero no vuelven a emitir una etapa ya notificada para el mismo servicio.
