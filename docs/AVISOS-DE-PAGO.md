# Avisos de pago en iPhone

**Ajustes → Notificaciones → Avisos de pago**. Se requiere iniciar sesión, sincronizar los pagos y abrir la app desde el icono de la pantalla de inicio en iOS/iPadOS 16.4 o posterior. Activar es voluntario. Un dispositivo receptor por cuenta; activar otro lo reemplaza. Los montos se ocultan de forma predeterminada. Si ya hay un formulario abierto, tocar el aviso solo enfoca la app, sin interrumpir la edición.

Se consulta la copia sincronizada y se envía un aviso agrupado por día a partir de las 8:00 a. m. (Bogotá), exactamente dos días civiles antes del vencimiento. Se excluyen los pagos marcados o cubiertos por completo y se considera el saldo parcial. Los cambios que solo estén guardados en el teléfono no cuentan hasta sincronizar. Si se agrega otro pago el mismo día después de emitir el aviso, no se emite un segundo. No se muestran nombres de categorías en pantalla bloqueada, incluso si se habilitan los montos.

## Preparación y activación controlada

1. Usar **staging**, con usuarios y vencimientos ficticios. Aplicar únicamente la migración aditiva `supabase/migrations/202612110001_payment_reminders.sql`. Conserva el esquema y las políticas preexistentes. Verificar que el rol de servicio pueda leer las filas de `public.cuentas` en staging mediante la función RPC y que las políticas nieguen acceso a otras cuentas.
2. Generar un par VAPID diferente por ambiente. Guardar `MOTO_VAPID_PRIVATE`, `MOTO_VAPID_PUBLIC`, `MOTO_VAPID_SUBJECT` (contacto técnico válido) y `MOTO_CRON_SECRET` (aleatorio, mínimo 32 caracteres) en secretos de la función. Nunca guardar la clave privada, el secreto de cron ni suscripciones en Git o mensajes. Guardar el mismo secreto de cron en Supabase Vault como `moto_payment_cron_secret` y la URL base de staging en `moto_payment_project_url`.
3. Desplegar `payment-reminders` en staging. Está pensada para desencadenamiento **servidor a servidor**, con verificación propia del encabezado `x-moto-cron`, no con JWT de cliente (`supabase functions deploy payment-reminders --no-verify-jwt --project-ref <staging>`). No enlazarla desde el navegador. Una solicitud sin secreto se rechaza antes de leer datos. Los destinos se validan contra HTTPS de Apple, según su [documentación de Web Push](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers).
4. Servir la interfaz de staging bajo HTTPS, apuntando únicamente al proyecto de prueba. En el archivo público `supabase-config.js` configurar **solo** la clave VAPID pública de staging en `paymentPushPublicKey`. Vacía, la función queda deshabilitada para el usuario. Activar desde un iPhone físico y confirmar recepción con el equipo bloqueado y la app cerrada, usando uno o varios pagos ficticios con vencimiento a dos días.
5. Configurar Supabase Cron **solo después de comprobar el proyecto y la zona horaria**. Con cron en UTC, Bogotá 08:00–11:59 es 13:00–16:59 UTC. Una ejecución inicial a las 08:00 y cuatro por hora durante esa ventana permiten recuperarse de indisponibilidad antes de reclamar un envío. Revisar [Scheduling Edge Functions](https://supabase.com/docs/guides/functions/schedule-functions).

```sql
-- Ejecutar solo en el proyecto autorizado, con pg_cron y pg_net habilitados.
select cron.schedule('moto-payment-reminders','*/15 13-16 * * *',$job$
  select net.http_post(
    url := rtrim((select decrypted_secret from vault.decrypted_secrets
      where name='moto_payment_project_url'),'/') || '/functions/v1/payment-reminders',
    headers := jsonb_build_object(
      'Content-Type','application/json',
      'x-moto-cron',(select decrypted_secret from vault.decrypted_secrets
        where name='moto_payment_cron_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 10000
  );
$job$);
```

Los reclamos se guardan por cuenta y día para no duplicar notificaciones. `submitted` significa aceptado por el proveedor, no visto ni entregado al iPhone; `expired` desvincula suscripciones caducadas. Un envío ambiguo ya reclamado no se reintenta para no repetir el aviso. No se devuelven montos, conceptos o datos personales desde el despachador. La lectura programada usa únicamente la parte del presupuesto del último estado sincronizado y las suscripciones voluntarias. El despachador no escribe sobre los movimientos.

**Pausar:** desprogramar `moto-payment-reminders` en Cron. La app y los registros permanecen intactos. Si además se desea impedir nuevas activaciones, retirar la clave pública de la configuración y publicar el cambio por el canal habitual. No borrar suscripciones para una pausa temporal.

## QA local

- `node tests/payment-reminders.mjs`: reglas de fecha y pagos, paridad con la interfaz, privacidad.
- `node tests/payment-reminders-db.mjs` (requiere `@electric-sql/pglite`): aislamiento de cuentas, exclusión de cambios y reclamos duplicados.
- `deno run --allow-env tests/payment-reminders-edge.ts`: despachador con Supabase y proveedor simulados.
- `CHROMIUM_PATH=/ruta/a/chromium node tests/payment-reminders-browser.cjs`: interfaz y Service Worker con notificaciones simuladas.

## Aceite de motor (v100)

- Mi moto → Cambio de aceite calcula el saldo a partir del último cambio registrado (fecha, odómetro e intervalo del mantenimiento), y suma los kilómetros de las jornadas asociadas a esa moto posteriores a la última lectura conocida. No suma la jornada del mismo día de la lectura, pues no puede separar lo recorrido antes y después; al actualizar la lectura real se corrige esa diferencia. No suma kilómetros de otro vehículo. Las jornadas antiguas sin vehículo cuentan solo si hay una única moto; las realizadas sin registrar una jornada no se adivinan.
- Si se corrige o elimina una jornada, el saldo se vuelve a calcular. Otra lectura (servicio posterior o odómetro actualizado en la ficha) sirve como nuevo punto de partida sin duplicar kilómetros. Un cambio nuevo inicia otro ciclo. No modifica ingresos ni gastos.
- En Ajustes → Notificaciones, marcar **Avisarme del cambio de aceite** y guardar. Es una preferencia independiente de la visualización de montos. Sigue usando el mismo dispositivo inscrito. Se reclama un aviso al acercarse (300 km, o la mitad del intervalo si fuera menor) y otro al alcanzar/superar el límite. Si se salta el umbral, llega solo el de vencimiento. El próximo despacho matutino revisa el último estado sincronizado, no la edición que aún está en el teléfono.
- Aplicar también la migración aditiva `202612110002_oil_reminders.sql` antes de usar el despachador actualizado en staging. No habilitar en producción hasta confirmar el flujo con el iPhone bloqueado y la cuenta de prueba.
- QA: `node tests/oil-mileage.mjs`, `node tests/oil-mileage-browser.cjs`; el último usa Chromium y la interfaz real con datos ficticios.
