> **Actualización 23/10/2026:** el código actual usa el modelo en español. Para nombres vigentes, migración y validación, consulta [Modelo en español](MODELO_EN_ESPANOL.md). Las referencias técnicas anteriores de este documento describen el historial o planes previos; no ejecutes SQL antiguo contra el esquema traducido.

# Validación manual de adelantos

Ejecuta una vez `supabase/migrations/202610050004_manual_deposit.sql` en SQL Editor,
después de la migración de agenda. No repitas migraciones anteriores. El archivo
no registra pagos ni modifica estados de reservas existentes por sí solo.

Luego recarga la agenda, selecciona la fecha y busca una reserva pendiente:

1. Pulsa **Validar adelanto**.
2. Comprueba fuera de Reservania que recibiste el importe exacto indicado.
3. Selecciona Yape, efectivo, transferencia o tarjeta cobrada por un medio externo.
4. Introduce el número de operación/referencia (opcional para efectivo).
5. Marca la comprobación de dinero recibido y confirma.

La operación guarda en `public.booking_payments` el importe acordado, método,
referencia, usuario validador y fecha de validación del servidor. En la misma
transacción actualiza la reserva a `confirmed`. La señal existente de Realtime
notifica el cambio; el horario futuro pasa de amarillo a rojo. Las horas pasadas
siguen grises y la lista privada muestra el estado confirmado.

La reserva y el pago se bloquean/protegen contra validaciones duplicadas. Repetir
la misma solicitud devuelve el registro existente; otra validación sobre ese
adelanto se rechaza. Una reserva cancelada no admite validación. Los pagos no se
publican por WebSocket; su lectura requiere membresía y las escrituras se hacen
solo mediante la función que comprueba identidad y autorización.

## Alcance

- Solo registra el adelanto exacto de la reserva, actualmente S/ 10. No permite
  abonos parciales, registrar el total ni cobrar el saldo en esta entrega.
- Validar un adelanto no significa que la reserva esté totalmente pagada: una
  hora cuesta S/ 30, el adelanto es S/ 10 y quedan S/ 20 por cobrar.
- No consulta Yape, bancos ni pasarelas; no valida capturas ni procesa cargos.
  No ingresar números completos de tarjeta ni códigos de seguridad.
- Las reservas confirmadas no admiten la cancelación simple de pendientes.
  Corrección de pagos, reembolsos y anulación con auditoría siguen pendientes.
  Si un encargado se equivoca, no borrar registros ni cambiar estados a mano
  sin revisar el caso y preparar una operación compensatoria.
- La pantalla Cobros no es todavía un reporte contable; se valida desde Agenda.

Pruebas en PostgreSQL aislado comprueban importe, auditoría, reintento idempotente,
rechazo de duplicados/canceladas, permisos y cambio de disponibilidad a ocupada.
Pendiente aplicar y comprobar en Supabase remoto con una operación real.
