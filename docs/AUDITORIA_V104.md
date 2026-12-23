# Cuentas de Moto: auditoría de v103 y preparación de v104
**Fecha:** 22 de diciembre de 2026 (Bogotá). **Base pública:** 9793483. Las pruebas se ejecutaron con registros ficticios, sin escribir en las bases de datos de producción.

## Cobertura
| Área | Cobertura |
| --- | --- |
| Inicio / caja | Apertura, saldo, resumen, filtros de período, proyección y reservas. |
| Ingresos | Jornadas, comisiones fijas y porcentuales, edición histórica, registro de kilómetros y navegación. |
| Gastos | Alta y edición, recibo, categorías y vínculo con mantenimiento. |
| Finanzas | Costos reales vs calculados, reserva, cifras históricas, meta y proyección. |
| Presupuesto | Pagos marcados, vigencia, importes, proyección y privacidad. |
| Mi moto | Ficha, vehículos separados, mantenimiento, documentos, próximos vencimientos y cotizaciones. |
| Ajustes | Perfil y foto, cambios de cuenta simulados, respaldo validado, sincronización simulada, almacenamiento local y actualización PWA. |
| Avisos | Pruebas sintéticas de inscripción, preferencias, clic y desactivación; SQL de aislamiento y deduplicación. |

## Correcciones preparadas
- **Aceite:** Ajustes → Mi moto → Cambio de aceite → Editar intervalo. Kilómetros positivos y meses opcionales, vista previa, cancelación, guardado y recálculo. Conserva ID, fecha, odómetro del servicio y movimientos; no crea un mantenimiento ni un gasto. Los meses generan vencimiento en la app; el aviso push de aceite sigue basado en kilómetros. La actualización de la función Edge permite rearmar el aviso de kilometraje si el intervalo cambia y ya se envió un aviso para el servicio original. No requiere migración de SQL.
- **Proyección diaria:** diferencia un costo desconocido de un cero indicado expresamente. Exige reserva positiva por km y permite cero explícito en parqueadero y otros costos. Conserva montos registrados; la simulación no cambia caja.
- **QA:** actualiza rutas/controles y referencias de versión que habían quedado obsoletos en siete suites para probar la navegación actual.

## Oportunidades identificadas
| Prioridad | Hallazgo y consecuencia | Recomendación |
| --- | --- | --- |
| Alta | Al editar un gasto vinculado a mantenimiento y poner fecha de mañana, se mueve la fecha del servicio y el seguimiento de aceite desaparece. Caso de prueba: 10.000 km, intervalo 2.000 km, mantenimiento guardado hoy; cambiar fecha del gasto a mañana. | Separar fecha de realización y fecha de pago, o impedir fecha futura cuando corresponda a un servicio realizado; conservar el vínculo con el gasto. |
| Alta | Cambiar el nombre de la categoría Parqueadero por Garaje privado puede reclasificar $5.000 pagados como otros costos. Un importe manual de parqueadero podría contabilizarse dos veces. | Introducir identificador persistente y tipo de categoría, independiente del nombre; migrar con cuidado y probar balances. |
| Alta | Referencias SOAT/avalúo/impuesto y etiquetas están limitadas a 2026. | Gestionar tablas por vigencia; mostrar año, fecha de actualización y fuente oficial; conservar valores manuales y no estimar tarifas no confirmadas. |
| Media | El historial solo muestra 15 servicios, sin paginación/búsqueda ni edición integral. | Filtros por fecha y componente, mostrar todo con paginación, edición segura y auditabilidad. |
| Media | Riesgo por revisión de código: al aplicar una copia remota, algunos formularios pueden recargarse con datos guardados. | Detectar borradores, avisar y permitir conservar o descartar de forma explícita. |
| Media | Se mezclan la caja, la reserva y la ganancia estimada como conceptos próximos. | Separar visualmente con etiquetas sencillas: dinero real, reserva recomendada, obligaciones personales y resultado libre; acceso directo a los costos. |
| Baja | El seguimiento de aceite puede resumirse mejor visualmente. | Barra de progreso, km restantes, fecha límite, estado y próximo odómetro. Mantener grafito/azul, controles compactos centrados y etiquetas accesibles. |
| Baja | El código contiene reglas de mantenimiento, finanzas y UI mezcladas en app.js. | Continuar separando lógica pura y presentación por módulos, añadir pruebas de regresión por componente. |

## Límites de verificación
Se utilizaron Chromium en tamaños 320–1280 px y pruebas unitarias/SQL con datos ficticios. No se confirma Safari de un iPhone físico ni recepción de avisos de producción; el cambio de función Edge se debe verificar por separado. Cuatro enlaces oficiales vehiculares pudieron leerse y el de Hacienda Bogotá existe en índice oficial, aunque no permitió lectura directa durante la auditoría. Las oportunidades no son cambios desplegados.
