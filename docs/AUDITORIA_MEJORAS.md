# Auditoría de mejoras de Cuentas de Moto

**Fecha de revisión:** 6 de diciembre de 2026  
**Aplicación de referencia:** [Mi Moto](https://mi-moto.vercel.app/)  
**Alcance:** observación de la app de referencia en solo lectura y revisión de la versión local de Cuentas de Moto. La aplicación de referencia no se modificó.

## Comparación general

La referencia prioriza tarjetas compactas para saldo e indicadores, accesos de acción rápida y pagos agrupados por semana. Cuentas de Moto ya contiene esos patrones en el inicio, junto con métricas de ingreso bruto/neto, desglose de gastos, jornada, combustible, mantenimiento, pagos por semana, historial de pagos, presupuestos por categoría y tendencia semanal. La mayor oportunidad encontrada fue relacionar la meta presupuestada con el avance real del día y hacer visible la autoría del producto.

## Mejoras priorizadas y estado

| Módulo | Revisión y recomendación | Estado |
| --- | --- | --- |
| Inicio y resumen | Mantener la ecuación Acumulado + Hoy = Disponible y mostrar el avance de hoy respecto a la meta mínima diaria, con monto faltante, porcentaje y una barra que cambie a verde al alcanzarla. Ocultarla si el período seleccionado no incluye hoy. | **Aplicada** en `home-goal-progress`. |
| Métricas y fórmulas | Evitar que Inicio y Presupuesto mantengan fórmulas paralelas. Compartir una sola proyección diaria basada en días laborados, suma del presupuesto, tarifa mínima por km/hora, comisión, gasolina y mantenimiento. | **Aplicada** con `dailyGoalProjection()`. |
| Ingresos y jornadas | Conservar registro por aplicación, fecha, km y horas; mantener advertencia al reemplazar la jornada del día y filtros para jornadas anteriores. Próxima mejora recomendada: permitir adjuntar una nota o foto opcional al cierre diario. | La captura, edición y filtros ya existen; la nota/foto queda como propuesta futura. |
| Gastos | Mantener los tipos Moto/Personal, adjunto de recibo, edición y desglose mensual. Se añadió búsqueda por categoría, observación o valor sin quitar los filtros por tipo, mes y categoría; una futura mejora sería permitir buscar también entre varios meses a la vez. | **Aplicada** búsqueda dentro del mes seleccionado; los filtros de tipo, mes y categoría siguen activos. |
| Finanzas y reportes | Mantener separadas las lecturas de neto operativo y disponible después de gastos personales; conservar comparativo mensual, rentabilidad por día y tendencia semanal. Etiquetar cualquier cifra estimada para diferenciarla de los movimientos registrados. | Fórmulas y explicaciones existentes; la nueva proyección se marca como meta estimada y el resumen indica el faltante. |
| Presupuesto | Usar el total de categorías presupuestadas como gasto fijo, respetar los días de trabajo configurados y compartir la proyección entre la pantalla de presupuesto y el inicio. | **Aplicada** mediante la fórmula compartida; el inicio refleja la meta guardada. |
| Pagos | Mantener la navegación por semana y el historial mensual con filtros por estado; identificar pagos vencidos y distinguir los marcados a mano de los cubiertos por gastos registrados; al marcar pagado, reflejar el saldo presupuestario pendiente como gasto y recalcular los paneles. | **Aplicado y corregido:** marcar un pago registra como gasto la diferencia entre el presupuesto y los gastos manuales existentes; desmarcar retira únicamente el gasto asociado. Inicio y Presupuesto se vuelven a renderizar. El historial aclara que la marca no equivale a comprobante. |
| Moto y obligaciones | Mantener cálculos de reserva y vencimientos editables, y dejar claro cuándo placa, tarifa o fecha son datos ingresados por el usuario. No presentar una estimación como consulta oficial. | Ya existe el aviso de que RUNT no se consulta automáticamente y enlaces a fuentes oficiales. |
| Perfil, ajustes y sincronización | Mantener el perfil, los respaldos, el estado de sesión y el control de conflicto entre dispositivos. La sincronización debe seguir explicando qué copia se guarda si hay diferencias. | El flujo existente cumple este comportamiento; no se cambia el esquema ni la información personal. |
| Formularios y botones | Mantener etiquetas accesibles, botones táctiles grandes, acciones destructivas con confirmación y mensajes de resultado. Priorizar títulos cortos y texto de ayuda junto al campo cuando haya una fórmula o efecto financiero. | La base actual ya incluye etiquetas, estados `aria-live`, confirmación para borrar y estilos táctiles; se documenta junto con cada flujo. |
| Diseño responsive | Mantener una sola interfaz y un solo código para web y PWA, tarjetas compactas y áreas seguras del iPhone. Revisar primero los estilos responsive existentes antes de añadir nuevos overrides. | Ya implementado; el nuevo progreso usa una sola banda compacta y se adapta al ancho. |
| Autoría | Mostrar el crédito y el año actualizado dentro de la aplicación, en web y PWA. | **Aplicada** en el pie visible de la interfaz. |
| Mantenimiento del código | Registrar fórmulas, estados de color, almacenamiento y eventos en la guía; reducir reglas CSS duplicadas solo cuando una consolidación conserve los breakpoints y el aspecto actual. | Se actualizan la guía y esta auditoría. La consolidación total de CSS queda para una fase visual con captura de referencia por tamaño. |

## Cambios aplicados en esta revisión

1. `dailyGoalProjection(month, monthStats)` contiene la fórmula compartida para monto mínimo/máximo diario, kilómetros necesarios, comisiones, combustible y mantenimiento. Presupuesto e Inicio consumen los mismos resultados.
2. El inicio muestra el progreso de hoy contra la meta mínima cuando el período activo incluye la fecha de hoy. Informa el ingreso bruto actual, lo que falta o cuánto superó la meta; el progreso se limita visualmente a 100 % y el estado alcanzado se identifica con texto y color verde.
3. El crédito muestra `© [año actual] Jhon Zarate · Diseño y desarrollo de Cuentas de Moto` en el pie de la web y de la PWA. El año se actualiza automáticamente.
4. Se documentan las mejoras, las fórmulas, sus límites y las propuestas futuras en esta auditoría y en la guía técnica.

## Fórmula del progreso diario

- `gastoFijoDiario = suma de presupuestos por categoría / días laborados al mes`.
- `aporteNetoPorKm = tarifa mínima por km × (1 − comisión efectiva) − gasolina por km − mantenimiento por km`.
- `kmMínimos = techo(gasto fijo diario / aporte neto por km)`, cuando el aporte es positivo; el recorrido configurado por jornada funciona como mínimo.
- `metaMínimaDiaria = máximo(tarifa mínima por km × km de jornada calculados, tarifa mínima por hora × horas configuradas)`.
- `progreso = ingreso bruto de hoy / meta mínima diaria`; la visualización no pasa de 100 %, pero el texto muestra el excedente si se alcanzó.

La comisión efectiva usa el promedio ponderado de comisiones observadas en el mes seleccionado cuando hay ingresos; sin datos, usa el promedio de las tarifas configuradas, o 15 % si no se han definido tarifas. Los montos estimados son referencias para planear y no son transacciones registradas.