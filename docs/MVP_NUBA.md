# NUBA · Producto mínimo viable (fase uno: reservas y pagos)

Basado en el **Plan de Negocio NUBA, capítulo 3 (Gestión operativa)**. Este documento explica qué hace el
código, cómo se relaciona con el plan y qué queda pendiente.

## Módulos del plan (3.1) y su implementación

| Módulo del plan | Qué hace NUBA | Control principal | Dónde está |
|---|---|---|---|
| Catálogo y filtros | Búsqueda por necesidad declarada, especialidad, ubicación, precio máximo y texto; orden por próximo horario o precio | Solo servicios activos de centros publicados (RLS) | `/`, `api/v1/catalogo` |
| Disponibilidad | Horarios por servicio (turnos partidos), duración, profesional; feriados y bloqueos | Una agenda por servicio; las citas no se solapan (restricción de exclusión) | `servicios`, `horarios_servicio`, `bloqueos_agenda`, `consultar_disponibilidad` |
| Reserva y pago | Bloqueo de **5 minutos**, checkout Niubiz y confirmación | El pago se valida **en el servidor** con Niubiz; el importe sale de la base | `crear_cita`, `iniciar_pago`, `registrar_resultado_pago`, `api/v1/pagos/*` |
| Cuenta del paciente | Mis citas, constancia de pago, cancelación según condiciones | Cada cuenta ve solo sus citas y pagos | `/mis-citas`, `/perfil` |
| Panel del centro | Agenda diaria/semanal, registrar atención o inasistencia, cancelar, devoluciones, liquidación | Roles `administrador` / `recepcion`; cada función revisa la membresía | `/panel`, `/panel/liquidacion` |
| Tienda (fase dos) | No incluida | Requiere revisión sanitaria (DIGEMID) y contractual | — |

## Flujo de reserva (plan 3.3)

1. El paciente elige un horario **libre**. NUBA solo asigna cupos autorizados por el centro.
2. `crear_cita` bloquea el horario 5 minutos (`pendiente_pago`). Reintentar la misma solicitud no duplica la cita.
   Máximo 2 bloqueos simultáneos por cuenta para evitar acaparar horarios.
3. `iniciar_pago` crea un intento con un **número de compra** nuevo (purchaseNumber de Niubiz).
4. El servidor pide a Niubiz el token de seguridad y el token de sesión (con datos antifraude MDD).
5. El navegador abre el formulario de Niubiz (`checkout.js`). **NUBA nunca ve la tarjeta completa.**
6. Niubiz envía el `transactionToken` a `/api/v1/pagos/niubiz/respuesta`. El servidor llama a la API de
   autorización con el importe **guardado en la base** y registra el resultado con la clave secreta.
7. Resultado:
   - Aprobado y la cita seguía bloqueada → **confirmada**.
   - Aprobado tarde, pero el horario sigue libre → **confirmada** (no se desplaza a nadie).
   - Aprobado tarde y el horario ya fue tomado → **pago por revisar** + devolución pendiente (plan: devolver o reprogramar).
   - Rechazado → la cita sigue pendiente y puede reintentar con otro número de compra.
   - Sin respuesta (timeout) → el intento queda «por verificar»; **no se marca nada** para no cobrar dos veces.
8. Una notificación repetida o recargar la página no produce otro registro ni otro cargo.

## Cancelaciones, devoluciones y liquidación (plan 3.4)

- El paciente cancela hasta `horas_minimas_cancelacion` antes (24 h por defecto), visible **antes de pagar**.
- El centro puede cancelar siempre (con motivo, visible para el paciente).
- Toda cancelación de una cita pagada deja la **devolución pendiente**; el administrador del centro la marca
  como realizada cuando se ejecuta (anulación en Niubiz o transferencia).
- La comisión (10 % por defecto, configurable por centro) se **congela en cada cita** al reservar y se
  liquida solo sobre citas **atendidas**. Las inasistencias se muestran aparte (tratamiento según convenio).

## Datos personales (plan 5.3, Ley 29733)

- Datos mínimos: nombres, documento, teléfono y correo. **Sin datos clínicos** (no hay campo de síntomas).
- La persona atendida puede ser un familiar; sus datos se copian solo en la cita.
- La publicidad requiere un consentimiento **separado y opcional**.
- Las categorías de necesidad son orientativas: NUBA no interpreta síntomas.
- Emergencias: el pie de página remite a emergencias y al 106 (SAMU).

## Pendiente (no incluido en este MVP)

| Tema | Motivo |
|---|---|
| Anulación automática en Niubiz (API de reversa) y API de consulta para intentos «por verificar» | Hoy la devolución se marca manualmente; agregar tras probar en sandbox |
| Libro de Reclamaciones virtual (Indecopi) | Obligatorio antes de operar con público |
| Términos de uso y política de privacidad (texto legal) | Requiere revisión legal |
| Edición de servicios y horarios desde el panel | En el piloto se cargan por SQL (ver `datos_prueba.sql` como plantilla) |
| Recordatorios por correo o WhatsApp | Fase posterior |
| Comprobantes tributarios | Los emite el centro (boleta/factura); NUBA muestra una constancia de pago |
| Pruebas de navegador de extremo a extremo | Las pruebas actuales cubren base de datos, Niubiz (simulado) y acceso |
| Tienda (fase dos) | Condicionada a revisión sanitaria |
