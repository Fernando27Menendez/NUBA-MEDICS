> **Actualización 23/10/2026:** el código actual usa el modelo en español. Para nombres vigentes, migración y validación, consulta [Modelo en español](MODELO_EN_ESPANOL.md). Las referencias técnicas anteriores de este documento describen el historial o planes previos; no ejecutes SQL antiguo contra el esquema traducido.

# Negocios y reservas sin cuenta

## Regla de tiempo (06/10/2026)

Navegar, elegir negocio/cancha, mirar horarios y completar el formulario no tienen
vencimiento ni bloquean la cancha. Solo la inserción exitosa de una reserva comienza
la retención de 15 minutos completos. Supabase guarda el vencimiento; recargar,
abrir otra pestaña o reintentar la misma solicitud no lo extiende. El contador
visible usa el reloj de Supabase y tiempo monotónico del navegador. La lectura de
estado cada 15 segundos confirma vencimiento o validación; al llegar a cero el
contador no finge una confirmación ni un cambio de estado local.

Después de `005`, ejecutar una vez `202610060001_guest_countdown.sql`. Añade la hora
del servidor a la consulta y da 900 segundos a nuevas reservas. No extiende ni
reescribe los plazos de reservas ya creadas. El plazo ya no se acorta al inicio
del turno, por decisión de ofrecer los 15 minutos completos; puede solaparse con
el inicio si se separa a última hora.

La finalidad comercial del plazo es pagar el adelanto. Hasta conectar el pago,
la única prueba registrada es la validación manual del encargado antes del
vencimiento. Un comprobante enviado fuera de la app no cambia el estado por sí
solo. Al integrar pagos, un pago válido recibido a tiempo deberá detener la
expiración de forma transaccional; una captura requerirá un estado de revisión
con reglas propias. Esa parte no se considera implementada todavía.

Ejecuta una vez `supabase/migrations/202610050005_guest_bookings.sql`, después de la
migración de adelantos. No borra reservas ni inserta datos de ejemplo.

## Flujo

1. `/` muestra negocios publicados reales. `/reservar` redirige a ese directorio.
2. «Ver horarios» abre `/negocios/<id>` con el catálogo de ese negocio.
3. Se elige cancha, fecha y hora. El formulario tiene pasos: Tus datos (nombre y teléfono) y Horario (modalidad y duración). Volver entre estos pasos no bloquea ni inicia el plazo.
4. «Continuar al pago» registra en PostgreSQL una reserva de origen invitado. Solo tras el éxito se abre el paso Adelanto; un conflicto mantiene al usuario en Horario. Reintentar una respuesta incierta conserva el mismo token y no crea otra reserva ni amplía el plazo.
5. `/mi-reserva#id=…&key=…` es el paso Adelanto con contador del servidor y seguimiento; copiar y guardar el enlace completo. Recargar consulta el mismo vencimiento.
6. El encargado valida el adelanto antes del vencimiento; sin confirmar se libera.

No se envía el enlace automáticamente por correo, SMS ni WhatsApp. No se cobra ni
se reciben comprobantes desde la pantalla del cliente: falta configurar el destino
real de pago y la recepción de evidencias. El cliente coordina fuera de la web y
el encargado registra dinero recibido con el flujo existente. No pagar una reserva
vencida; un pago tardío requiere revisión del negocio.

## Seguridad y alcance

- El token de 64 caracteres solo se guarda como SHA-256 en una tabla privada.
  Quien posee el enlace puede consultar ese seguimiento, que no devuelve teléfono
  ni nombre de cliente. No compartirlo con terceros.
- El secreto va en el fragmento URL y cuerpo de solicitud, no en query strings ni
  logs del código. Invitados no acceden a listas de reservas ni validan pagos.
- Idempotencia y exclusión de intervalos siguen vigentes. Retención de 15 minutos
  completos elegida por el propietario para nuevas reservas tras la migración del contador.
- Se puede reservar hasta 90 días adelante. Límite básico de tres solicitudes por
  teléfono normalizado por hora. No verifica posesión del teléfono y no sustituye
  CAPTCHA/limitación robusta antes de un despliegue público a gran escala.
- Vencimiento por reloj de PostgreSQL: al leer disponibilidad/seguimiento y antes
  de insertar reservas. Sin actividad las filas pueden quedar pendientes hasta
  la próxima consulta; nunca bloquean una nueva reserva tras la limpieza. Las
  vistas activas reconsultan cada 15–30 segundos. No requiere Cron para liberar.
- Validar un pago vencido falla y revierte la inserción del movimiento en la misma
  transacción. Un invitado no puede extender por su cuenta el plazo.
- Login/registro de CLIENTES siguen siendo visuales y lo indican. El flujo invitado
  no los requiere. El login de negocio es real. Asociar a futuras cuentas requiere
  demostrar posesión de la reserva, nunca solo coincidencia del teléfono.

Pruebas aisladas: creación anónima, repetición sin duplicar, token inválido,
privacidad, expiración y rechazo de confirmación tardía. Pendiente aplicar la
migración en Supabase y probar el flujo remoto con una reserva real.

## Reparación de instalación incompleta

Se detectó el error `42883: function public.expire_guest_bookings(uuid) does not exist`
al invocar la creación con una fecha pasada que se rechaza sin insertar reservas.
La función pública existía, pero faltaba una dependencia de la migración de invitados.
Ejecutar completo `supabase/migrations/202610060002_repair_guest_checkout.sql` en SQL Editor.
Requiere la base de agenda y adelantos (`202610050004_manual_deposit.sql`).
Completa columnas, tabla privada, funciones, permisos y disparador; conserva reservas
y vencimientos existentes. Se puede repetir. Incluye las reglas del contador y se
prueba tanto tras una instalación completa como con la migración de invitados omitida.
