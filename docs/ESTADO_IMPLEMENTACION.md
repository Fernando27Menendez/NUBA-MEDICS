> **Actualización 23/10/2026:** el código actual usa el modelo en español. Para nombres vigentes, migración y validación, consulta [Modelo en español](MODELO_EN_ESPANOL.md). Las referencias técnicas anteriores de este documento describen el historial o planes previos; no ejecutes SQL antiguo contra el esquema traducido.

# Estado de implementación · 05/10/2026

Marca provisional: **Reservania**. Actualizados interfaz, metadatos, paquete npm, documentos y variable `RESERVANIA_BUSINESS_ID`. Se mantiene la carpeta local existente para no romper el espacio de trabajo de VS Code. Se conserva únicamente la clave histórica del navegador para eliminar datos antiguos; no se vuelve a utilizar como almacenamiento.

## Cambio solicitado

Toda simulación operativa fue retirada. Primer negocio: RINCONCITO UNVIERSITARIO, una sola cancha. No se mantienen clientes, reservas, precios, estadísticas ni cobros de ejemplo. No hay reservas en localStorage ni botones para simular pagos.

## Implementado

Actualización: [directorio y reservas sin cuenta](RESERVAS_INVITADO.md), con enlace
privado y vencimiento de 15 minutos. Requiere la migración `202610050005_guest_bookings.sql`.

Catálogo publicado en Supabase y login del propietario verificados por sus capturas. Panel protegido por sesión y membresía; navegación Cliente/Negocio. Horario semanal lunes a domingo 07–23, vóley y fútbol 5, S/ 30 por hora y S/ 10 de adelanto fijo por reserva.

Agenda, API de disponibilidad pública sin datos personales, registro y cancelación de reservas manuales, validación transaccional en PostgreSQL, RLS y señal Realtime implementados localmente. **Pendiente aplicar `202610050003_booking_agenda.sql` en Supabase y verificar allí su funcionamiento.** La agenda no muestra horas libres si falla la consulta. Véase [Agenda real](AGENDA_REAL.md).

## Pendiente

Aplicar la nueva migración de reservas y verificar WebSockets en el proyecto. Faltan login/registro de clientes, autoservicio de reservas y retenciones con expiración, confirmación de adelantos, comprobantes, pagos, OCR y despliegue productivo. No se confirma ni cobra ningún pago con esta entrega. Las reservas manuales pendientes no expiran automáticamente; el encargado puede cancelarlas.

## Intervención del propietario

Ejecutar solo la nueva migración de agenda, siguiendo [los pasos](AGENDA_REAL.md). No recrear el negocio ni repetir las migraciones anteriores. Revisar las reservas reales con la cuenta de dueño y comprobar que la vista pública muestra solo ocupación.

Los planes maestros describen el objetivo futuro. Este documento describe el código actual y reemplaza el estado de demostración documentado el 03/10/2026.

## Verificación

Pruebas de autenticación y fallos de catálogo. Una prueba de integración ejecuta todas las migraciones en PostgreSQL embebido en memoria (PGlite): colisiones entre modalidades, intervalos adyacentes, horarios, fecha pasada, idempotencia, importes, cancelación y aislamiento entre miembros/visitantes. No usa Supabase remoto. No sustituye pruebas de concurrencia con conexiones independientes ni verificación del servicio Realtime remoto.
