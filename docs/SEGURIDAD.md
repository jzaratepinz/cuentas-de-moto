# Revisión defensiva de Cuentas de Moto (v86)

- **Página alojada:** política de contenido en el HTML que permite cargar JavaScript y archivos de la app sin habilitar JavaScript inline. El único destino de nube admitido es el proyecto configurado. Las peticiones de autenticación y sincronización no envían cookies, no se cachean y no siguen redirecciones. Las navegaciones externas no reciben el referrer.
- **Recuperación:** los tokens solo permanecen en memoria durante el flujo de recuperación. La app elimina los parámetros de autenticación de la dirección y limpia el almacenamiento temporal de versiones anteriores. Un correo de recuperación usa el enlace de entrada canónico. Un cambio de fragmento en la misma pestaña se puede atender sin recargar ni reemplazar registros.
- **Datos:** el respaldo v85 ya rechazaba contenido fuera de rangos y excluía credenciales. v86 conserva esa validación y restringe avatares a imágenes locales embebidas; aplica defensas de visualización a fechas, identificadores y odómetros. Las copias HTML sin conexión conservan su política separada y no incluyen configuración de nube.
- **Acceso a datos:** el esquema versionado habilita RLS y limita la lectura/escritura a la fila del usuario autenticado; el RPC se ejecuta con el rol del solicitante. Esta revisión del archivo no confirma la configuración de la base desplegada.

## Límites y siguientes pasos

La sesión normal aún conserva tokens mínimos en almacenamiento local para no perder el inicio de sesión del dispositivo. Una política HTML no aísla aplicaciones bajo el mismo origen ni equivale a cabeceras de servidor: usar un origen dedicado para esta app y, si se rediseña la autenticación, un backend que custodie la sesión con cookies `HttpOnly`. Si el alojamiento posterior permite cabeceras, configurar CSP en la respuesta y `frame-ancestors 'none'` ahí; esa directiva no funciona desde una etiqueta meta. En dispositivos compartidos, cerrar la sesión y conservar respaldos solo en ubicaciones privadas.

## Verificación local

`node tests/security-v86.cjs`: inicio, reapertura y recuperación ya abierta la app, con red simulada y sin cuentas reales. Las suites existentes cubren respaldo por archivo, cálculo, perfil, diseño, exportación portátil y arranque sin conexión. La auditoría no probó correos, políticas o sesiones del Supabase desplegado.

## Candidato v88: sesión de recuperación aislada de la cuenta

Restablecer una contraseña no inicia sesión automáticamente ni cambia la cuenta
ya abierta. Las credenciales del enlace solo viven en memoria y se descartan al
completar el flujo; nunca se usan para cargar datos de la cuenta. La pantalla
muestra el correo confirmado por el proveedor y limpia los campos al cerrar.
Si no había una sesión abierta, hay que entrar con la contraseña nueva.

La prueba de navegador usa dos cuentas ficticias, confirma el cierre sin
persistencia y conserva intacta la otra cuenta durante el restablecimiento. No
se enviaron correos reales ni se ejecutaron peticiones al Supabase publicado.
