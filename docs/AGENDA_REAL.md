> **Actualización 23/10/2026:** el código actual usa el modelo en español. Para nombres vigentes, migración y validación, consulta [Modelo en español](MODELO_EN_ESPANOL.md). Las referencias técnicas anteriores de este documento describen el historial o planes previos; no ejecutes SQL antiguo contra el esquema traducido.

# Conectar la agenda real

Actualización: [validación manual de adelantos](ADELANTO_MANUAL.md) añadida mediante
`202610050004_manual_deposit.sql`. Sustituye la limitación de confirmación manual
descrita abajo para la entrega inicial: ahora el encargado puede registrar el
adelanto verificado y confirmar la reserva. Cobro automático y saldo siguen pendientes.

## Paso manual en Supabase

El catálogo, el horario semanal y el dueño ya fueron verificados en las capturas.
Ejecuta una sola vez el archivo completo
`supabase/migrations/202610050003_booking_agenda.sql` en SQL Editor del mismo proyecto.
No repitas las migraciones anteriores. No inserta reservas de ejemplo.

La migración crea:

- `public.bookings`: cliente, teléfono, modalidad, intervalo, estado, tarifa y
  adelanto acordados. Lectura solo para miembros del negocio mediante RLS.
- `public.availability_versions`: señal pública sin datos personales para
  actualizar el horario. Solo este contador se incorpora a Supabase Realtime.
- `create_manual_booking`: valida identidad/membresía, configuración, modalidad,
  duración, fecha futura y horario semanal; calcula importes y registra la reserva.
- `cancel_manual_booking`: cancela únicamente reservas pendientes; conserva el
  registro y quién lo canceló. No realiza reembolsos ni elimina historial.
- `get_availability`: devuelve horas y ocupación del catálogo publicado, sin
  nombres, teléfonos, identificadores de reservas ni detalles de clientes.

Los roles públicos no pueden escribir directamente en las tablas. Las funciones
de escritura verifican `auth.uid()` y membresía incluso si se invocan por fuera
de Next.js. No requieren `service_role` en la web.

## Qué comprobar después

La interfaz muestra una semana de lunes a domingo, con horas en filas. «Ir a una fecha» abre el selector del navegador; las flechas avanzan o retroceden una semana y «Hoy» vuelve a la fecha de Lima. La columna elegida se resalta y sus reservas aparecen debajo. Seleccionar una celda libre en otra columna registra para ese día, no para el día que estaba seleccionado antes. En móvil se desplaza solo la tabla, con las horas fijas.

1. Recarga `/negocio` con tu sesión iniciada y elige una fecha futura.
2. Deben aparecer las franjas de 07:00 a 23:00. Las horas pasadas se muestran grises.
3. Para registrar una reserva REAL recibida por el encargado, selecciona una hora
   libre e ingresa nombre, teléfono, modalidad y duración. El envío escribe en Supabase.
4. El horario pasa a amarillo: **pendiente de adelanto**. La lista privada muestra
   la reserva, el total y el adelanto requerido. S/ 10 por reserva, sin multiplicarlo
   por duración; dos horas cuestan S/ 60 y requieren S/ 10 de adelanto.
5. En otra pestaña abre `/reservar`: debe actualizarse la ocupación sin revelar
   los datos del cliente. No permite reservar como visitante todavía.
6. Si corresponde cancelar una reserva real pendiente, usa Cancelar reserva y
   confirma la acción. La franja vuelve a verde y la lista conserva la cancelación.

No crees datos ficticios en la base del negocio para probar la interfaz. Las
pruebas automáticas usan un entorno aislado.

## Alcance y decisiones

- Verde: libre según la consulta del servidor. Amarillo: reserva manual pendiente
  de adelanto. Rojo: confirmada; reservado para la futura verificación de pagos.
  No hay botón para fingir cobros o confirmar adelantos en esta entrega.
- Las reservas manuales no son retenciones temporales de un checkout: bloquean
  hasta que un encargado las cancela o se implemente la confirmación del pago.
  No existe aún expiración automática ni retenciones públicas de clientes.
- Una sola cancha para vóley y fútbol; ambas modalidades usan el mismo recurso.
- La restricción de exclusión de PostgreSQL impide intervalos superpuestos aun
  ante peticiones concurrentes. Los extremos son `[inicio, fin)`: 08–09 y 09–10
  pueden coexistir. La tarifa y el adelanto se guardan como valores históricos.
- Una clave de idempotencia evita duplicar la misma solicitud al reintentar tras
  perder conexión. Si no se conoce el resultado, el formulario conserva el envío
  para reintentarlo sin cambiar sus datos. Cerrar y crear otra solicitud no ofrece
  esa garantía, aunque la restricción de solapamientos sigue protegiendo la cancha.
- Los mensajes WebSocket invalidan la consulta; nunca son la autoridad sobre
  disponibilidad. Al reconectar se reconsulta y existe respaldo cada 30 segundos
  con la pestaña visible. Cambios de configuración de horario/tarifa se recogen
  en nuevas consultas; los eventos inmediatos cubren reservas y cancelaciones.
- Para el primer local, Postgres Changes sobre contadores públicos tiene un
  alcance acotado. Al crecer, migrar a Broadcast/outbox por recurso y fecha,
  conservando el contrato HTTP. No se afirma haber implementado ya el outbox de
  los planes de arquitectura ni comprobado capacidad para muchos negocios.
- El horario actual admite horas completas, un intervalo diario y America/Lima.
  Festivos, cierres excepcionales, tarifas variables, otros rubros y horarios que
  crucen medianoche quedan fuera de esta primera operación.

## API

- `GET /api/v1/availability?resourceId=UUID&date=YYYY-MM-DD`: ocupación pública.
- `GET /api/v1/bookings?date=YYYY-MM-DD`: datos privados, sesión y membresía requeridas.
- `POST /api/v1/bookings`: reserva manual, sesión/membresía, origen mismo sitio.
- `PATCH /api/v1/bookings` con `{ "id": "UUID" }`: cancelación de pendiente.

La API usa cookies para la web. Android/iOS requerirán un adaptador de validación
de JWT Bearer; estos endpoints aún no implementan ese transporte. El identificador
del negocio sigue fijado en la configuración de esta primera instalación.

La migración remota y la suscripción Realtime del proyecto deben verificarse tras
ejecutar el SQL. Reservas de autoservicio, login de clientes, pagos, comprobantes,
recuperación de contraseña y despliegue de producción siguen pendientes.
