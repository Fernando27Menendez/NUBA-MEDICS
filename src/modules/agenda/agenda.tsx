'use client';
import { useState } from 'react';
import { usarCatalogo, type Catalogo } from '@/modules/catalogo/proveedor';
import { EstadoCatalogo } from '@/modules/catalogo/status';
import { hoyEnLima, type Franja, type Reserva } from '@/modules/reservas/contratos';
import { formatearSoles } from '@/modules/reservas/dominio';
import { PasosReserva } from '@/modules/reserva-web/pasos-reserva';
import { Modal } from '@/components/ui';
import { usarAgenda } from './use-agenda';
import { addDays, mondayOf, weekDays, formatDay } from './dates';

const labels = {
  libre: 'Libre',
  pendiente: 'Pendiente de adelanto',
  ocupada: 'Ocupada',
  pasada: 'Hora pasada',
};
const sport = (value: string) =>
  value === 'voley' ? 'Vóley' : value === 'futbol_5' ? 'Fútbol 5' : value;
const time = (value: string) =>
  new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(value));
type Recurso = Catalogo['recursos'][number];

export function Agenda({ admin = true }: { admin?: boolean }) {
  const { data } = usarCatalogo();
  const [fecha, setDate] = useState(hoyEnLima);
  const [recursoId, setResourceId] = useState('');
  const recurso = data?.recursos.find((item) => item.id === recursoId) ?? data?.recursos[0];
  return (
    <section className="real-agenda">
      <div className="page-heading">
        <div>
          <div className="eyebrow">{admin ? 'AGENDA DEL LOCAL' : 'ELIGE CUÁNDO JUGAR'}</div>
          <h1>
            Disponibilidad<span>.</span>
          </h1>
          <p>Hora de Perú · Vóley y fútbol comparten la misma cancha.</p>
        </div>
      </div>
      <EstadoCatalogo />
      {data && (
        <>
          <div className="agenda-controls">
            <div className="week-navigation">
              <button
                type="button"
                className="button secondary small-button"
                aria-label="Semana anterior"
                onClick={() => setDate(addDays(fecha, -7))}
              >
                ←
              </button>
              <button
                type="button"
                className="button secondary small-button"
                onClick={() => setDate(hoyEnLima())}
              >
                Hoy
              </button>
              <button
                type="button"
                className="button secondary small-button"
                aria-label="Semana siguiente"
                onClick={() => setDate(addDays(fecha, 7))}
              >
                →
              </button>
            </div>
            <label>
              Ir a una fecha
              <input
                aria-label="Fecha de la agenda"
                type="date"
                value={fecha}
                onChange={(event) => {
                  if (event.target.value) setDate(event.target.value);
                }}
              />
            </label>
            <label>
              Cancha
              <select
                value={recurso?.id ?? ''}
                onChange={(event) => setResourceId(event.target.value)}
              >
                {data.recursos.map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.nombre}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {recurso ? (
            <AgendaDia
              key={`${recurso.id}:${mondayOf(fecha)}`}
              recurso={recurso}
              fecha={fecha}
              admin={admin}
              onDateChange={setDate}
            />
          ) : (
            <p>No hay canchas activas.</p>
          )}
        </>
      )}
    </section>
  );
}

function AgendaDia({
  recurso,
  fecha,
  admin,
  onDateChange,
}: {
  recurso: Recurso;
  fecha: string;
  admin: boolean;
  onDateChange: (fecha: string) => void;
}) {
  const { snapshot, error, live, refresh } = usarAgenda(recurso.id, mondayOf(fecha), admin);
  const [selected, setSelected] = useState<{ franja: Franja; fecha: string } | null>(null);
  const [cancel, setCancel] = useState<Reserva | null>(null);
  const [payment, setPayment] = useState<Reserva | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const days = weekDays(fecha);
  const franjas = snapshot?.availability[selected?.fecha ?? fecha]?.franjas ?? [];
  const horas = [
    ...new Set(
      Object.values(snapshot?.availability ?? {}).flatMap((day) =>
        day.franjas.map((franja) => franja.hora),
      ),
    ),
  ].sort((a, b) => a - b);
  const reservas =
    snapshot?.reservas.filter(
      (item) =>
        item.recurso_id === recurso.id &&
        item.inicio >= new Date(`${fecha}T00:00:00-05:00`).toISOString() &&
        item.inicio < new Date(`${addDays(fecha, 1)}T00:00:00-05:00`).toISOString(),
    ) ?? [];
  const start = selected
    ? franjas.findIndex((item) => item.inicio === selected.franja.inicio)
    : -1;
  let maxHours = 0;
  if (start >= 0)
    for (let index = start; index < franjas.length && franjas[index].estado === 'libre'; index++)
      maxHours++;
  async function cancelBooking() {
    if (!cancel) return;
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/v1/reservas', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: cancel.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setCancel(null);
      setMessage('Reserva cancelada. El horario vuelve a estar disponible.');
      refresh();
    } catch (failure) {
      setMessage(failure instanceof Error ? failure.message : 'No se pudo cancelar.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="week-title">
        <div>
          <span className="eyebrow">
            SEMANA DEL {formatDay(days[0], { day: 'numeric', month: 'long' })} AL{' '}
            {formatDay(days[6], { day: 'numeric', month: 'long', year: 'numeric' })}
          </span>
          <h2>{recurso.nombre}</h2>
        </div>
        <p aria-live="polite">
          Día seleccionado
          <br />
          <strong>
            {formatDay(fecha, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </strong>
        </p>
      </div>
      <div className="agenda-sync">
        <span>
          {live ? 'Actualizaciones conectadas' : 'Actualización de respaldo cada 30 segundos'}
        </span>
        <button type="button" className="button secondary small-button" onClick={refresh}>
          Actualizar
        </button>
      </div>
      <p role="status">{message}</p>
      {error ? (
        <div className="notice danger" role="alert">
          {error}
        </div>
      ) : !snapshot ? (
        <p role="status">Consultando disponibilidad real…</p>
      ) : (
        <>
          <div className="agenda-legend">
            <span className="franja-free">Libre</span>
            <span className="franja-pending">Pendiente de adelanto</span>
            <span className="franja-occupied">Ocupada</span>
          </div>
          {!horas.length ? (
            <p className="panel">El local no tiene horarios de atención esta semana.</p>
          ) : (
            <div
              className="week-table-scroll"
              role="region"
              aria-label="Horario semanal, desplaza horizontalmente para ver todos los días"
              tabIndex={0}
            >
              <table className="week-table">
                <caption>Horario semanal de {recurso.nombre} · Hora de Perú</caption>
                <thead>
                  <tr>
                    <th scope="col">Horas</th>
                    {days.map((day) => (
                      <th scope="col" key={day} className={day === fecha ? 'selected-day' : ''}>
                        <button
                          type="button"
                          aria-pressed={day === fecha}
                          onClick={() => onDateChange(day)}
                          aria-label={`Ver ${formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}`}
                        >
                          <span>{formatDay(day, { weekday: 'long' })}</span>
                          <strong>{formatDay(day, { day: '2-digit', month: '2-digit' })}</strong>
                          {day === hoyEnLima() && <small>Hoy</small>}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {horas.map((hour) => (
                    <tr key={hour}>
                      <th scope="row">
                        {String(hour).padStart(2, '0')}:00 – {String(hour + 1).padStart(2, '0')}:00
                      </th>
                      {days.map((day) => {
                        const franja = snapshot.availability[day]?.franjas.find(
                          (item) => item.hora === hour,
                        );
                        return (
                          <td key={day} className={day === fecha ? 'selected-day' : ''}>
                            {franja ? (
                              <button
                                type="button"
                                className={`week-franja franja-${franja.estado}`}
                                disabled={franja.estado !== 'libre'}
                                aria-label={`${formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}, ${time(franja.inicio)} a ${time(franja.fin)}, ${labels[franja.estado]}`}
                                onClick={() => {
                                  onDateChange(day);
                                  setMessage('');
                                  setSelected({ franja, fecha: day });
                                }}
                              >
                                {franja.estado === 'pendiente' ? 'Pendiente' : labels[franja.estado]}
                              </button>
                            ) : (
                              <span className="closed-franja">Cerrado</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="agenda-explanation">
            {admin
              ? 'Selecciona una hora libre para registrar una reserva real. El adelanto queda pendiente de cobro; estas reservas manuales se liberan al cancelarlas.'
              : 'Elige una hora libre y reserva sin cuenta. Tendrás hasta 15 minutos para coordinar la confirmación con el negocio. No se procesan pagos desde esta web.'}
          </p>
          {admin && (
            <section className="panel reserva-list">
              <h2>Reservas del {formatDay(fecha, { day: 'numeric', month: 'long' })}</h2>
              {!reservas.length ? (
                <p>No hay reservas registradas para esta cancha y fecha.</p>
              ) : (
                reservas.map((reserva) => (
                  <article key={reserva.id}>
                    <div>
                      <strong>
                        {time(reserva.inicio)} – {time(reserva.fin)} ·{' '}
                        {reserva.nombre_cliente}
                      </strong>
                      <p>
                        {sport(reserva.modalidad)} · {reserva.telefono_cliente}
                      </p>
                      {reserva.adelantos_verificados && (
                        <p>
                          Adelanto validado: {formatearSoles(reserva.adelantos_verificados.importe_centimos)} ·{' '}
                          {reserva.adelantos_verificados.medio === 'efectivo'
                            ? 'Efectivo'
                            : reserva.adelantos_verificados.medio === 'tarjeta'
                              ? 'Tarjeta'
                              : reserva.adelantos_verificados.medio === 'transferencia'
                                ? 'Transferencia'
                                : 'Yape'}{' '}
                          · Saldo por cobrar:{' '}
                          {formatearSoles(reserva.total_centimos - reserva.adelantos_verificados.importe_centimos)}
                        </p>
                      )}
                      <p>
                        {reserva.estado === 'vencida'
                          ? 'Vencida'
                          : reserva.estado === 'cancelada'
                            ? 'Cancelada'
                            : reserva.estado === 'confirmada'
                              ? 'Confirmada'
                              : 'Pendiente de adelanto'}{' '}
                        · Total {formatearSoles(reserva.total_centimos)} · Adelanto requerido{' '}
                        {formatearSoles(reserva.adelanto_requerido_centimos)}
                      </p>
                    </div>
                    {reserva.estado === 'pendiente_adelanto' && (
                      <div className="reserva-actions">
                        <button
                          type="button"
                          className="button primary small-button"
                          onClick={() => setPayment(reserva)}
                        >
                          Validar adelanto
                        </button>
                        <button
                          className="button secondary small-button"
                          onClick={() => {
                            setMessage('');
                            setCancel(reserva);
                          }}
                        >
                          Cancelar reserva
                        </button>
                      </div>
                    )}
                  </article>
                ))
              )}
            </section>
          )}
        </>
      )}
      {selected && (
        <FormularioReserva
          recurso={recurso}
          guest={!admin}
          fecha={selected.fecha}
          franja={selected.franja}
          maxHours={maxHours}
          available={!!snapshot && !error}
          onClose={() => setSelected(null)}
          onSaved={() => {
            setSelected(null);
            setMessage('Reserva guardada en Supabase, pendiente de adelanto.');
            refresh();
          }}
        />
      )}
      {payment && (
        <FormularioAdelanto
          reserva={payment}
          onClose={() => setPayment(null)}
          onSaved={() => {
            setPayment(null);
            setMessage('Adelanto validado. Reserva confirmada.');
            refresh();
          }}
        />
      )}
      <Modal
        open={!!cancel}
        onClose={() => {
          if (!busy) setCancel(null);
        }}
        title="Cancelar reserva"
        description="Esta acción libera el horario de la reserva pendiente de adelanto."
      >
        <p>
          {cancel?.nombre_cliente} · {cancel && time(cancel.inicio)}
        </p>
        <p role="status">{message}</p>
        <button type="button" className="button primary" disabled={busy} onClick={cancelBooking}>
          {busy ? 'Cancelando…' : 'Confirmar cancelación'}
        </button>
      </Modal>
    </>
  );
}

function FormularioAdelanto({
  reserva,
  onClose,
  onSaved,
}: {
  reserva: Reserva;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [medio, asignarMedio] = useState('yape');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState<Record<string, unknown> | null>(null);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = retry ?? {
      id: reserva.id,
      accion: 'validar_adelanto',
      medio,
      referencia: form.get('referencia') ?? '',
      verificado: form.get('verificado') === 'on',
      solicitudId: crypto.randomUUID(),
    };
    setBusy(true);
    setError('');
    setRetry(payload);
    try {
      const response = await fetch('/api/v1/reservas', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status < 500) setRetry(null);
        throw new Error(result.error);
      }
      onSaved();
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'No se pudo comprobar el resultado. Reintenta la misma validación.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      open
      onClose={() => {
        if (!busy) onClose();
      }}
      title="Validar adelanto"
      description={`${reserva.nombre_cliente} · ${time(reserva.inicio)} – ${time(reserva.fin)}`}
    >
      <form className="reserva-form" onSubmit={submit}>
        <p>
          Adelanto recibido: <strong>{formatearSoles(reserva.adelanto_requerido_centimos)}</strong>
        </p>
        <p>
          Saldo después del adelanto:{' '}
          <strong>{formatearSoles(reserva.total_centimos - reserva.adelanto_requerido_centimos)}</strong>
        </p>
        <fieldset disabled={busy || !!retry}>
          <label>
            Medio de pago
            <select value={medio} onChange={(event) => asignarMedio(event.target.value)}>
              <option value="yape">Yape</option>
              <option value="efectivo">Efectivo</option>
              <option value="transferencia">Transferencia</option>
              <option value="tarjeta">Tarjeta (cobro externo)</option>
            </select>
          </label>
          <label>
            {medio === 'efectivo' ? 'Referencia (opcional)' : 'Número de operación o referencia'}
            <input
              name="referencia"
              required={medio !== 'efectivo'}
              maxLength={120}
              autoComplete="off"
            />
          </label>
          <label className="payment-ack">
            <input type="checkbox" name="verificado" required />
            He comprobado que recibimos {formatearSoles(reserva.adelanto_requerido_centimos)} para esta reserva.
          </label>
        </fieldset>
        <p>
          Registra únicamente dinero ya recibido. Esto no cobra al cliente ni verifica
          automáticamente Yape o tarjeta. No ingreses números de tarjeta ni códigos de seguridad.
        </p>
        {retry && (
          <p>Si la conexión falló, reintenta sin cambiar los datos para evitar duplicados.</p>
        )}
        <p role="alert">{error}</p>
        <button type="submit" className="button primary" disabled={busy}>
          {busy
            ? 'Validando…'
            : retry
              ? 'Reintentar validación'
              : 'Validar adelanto y confirmar reserva'}
        </button>
      </form>
    </Modal>
  );
}

function FormularioReserva({
  guest = false,
  recurso,
  fecha,
  franja,
  maxHours,
  available,
  onClose,
  onSaved,
}: {
  recurso: Recurso;
  guest?: boolean;
  fecha: string;
  franja: Franja;
  maxHours: number;
  available: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [horas, setHours] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState<Record<string, unknown> | null>(null);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (guest && step === 1) {
      setStep(2);
      return;
    }
    const form = new FormData(event.currentTarget);
    const payload = retry ?? {
      recursoId: recurso.id,
      fecha,
      horaInicio: franja.hora,
      horas,
      modalidad: form.get('modalidad'),
      nombreCliente: form.get('nombreCliente'),
      telefonoCliente: form.get('telefonoCliente'),
      ...(guest
        ? {
            token:
              crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', ''),
          }
        : { solicitudId: crypto.randomUUID() }),
    };
    setBusy(true);
    setError('');
    setRetry(payload);
    try {
      const response = await fetch(guest ? '/api/v1/reservas-invitado' : '/api/v1/reservas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status < 500) setRetry(null);
        throw new Error(result.error);
      }
      if (guest)
        window.location.assign(
          `/mi-reserva#id=${encodeURIComponent(result.data.id)}&key=${encodeURIComponent(String(payload.token))}`,
        );
      else onSaved();
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'Conexión interrumpida. Reintenta para comprobar si quedó guardada.',
      );
    } finally {
      setBusy(false);
    }
  }
  const total = (recurso.precio_hora_centimos ?? 0) * horas;
  const deposit = recurso.adelanto_fijo_centimos ?? (recurso.adelanto_hora_centimos ?? 0) * horas;
  return (
    <Modal
      open
      onClose={() => {
        if (!busy) onClose();
      }}
      title={guest ? 'Reservar sin cuenta' : 'Registrar reserva'}
      description={`${recurso.nombre} · ${fecha} · Desde ${time(franja.inicio)}`}
    >
      {guest && <PasosReserva step={step} />}
      <form className="reserva-form" onSubmit={submit}>
        <fieldset disabled={busy || !!retry} hidden={guest && step !== 1}>
          <label>
            Nombre del cliente
            <input
              name="nombreCliente"
              autoComplete={guest ? 'name' : 'off'}
              required
              minLength={2}
              maxLength={120}
            />
          </label>
          <label>
            Teléfono de contacto
            <input
              name="telefonoCliente"
              type="tel"
              autoComplete={guest ? 'tel' : 'off'}
              required
              minLength={6}
              maxLength={30}
            />
          </label>
        </fieldset>
        <fieldset disabled={busy || !!retry} hidden={guest && step !== 2}>
          <label>
            Modalidad
            <select name="modalidad" required>
              {recurso.modalidades?.map((value) => (
                <option key={value} value={value}>
                  {sport(value)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Duración
            <select value={horas} onChange={(event) => setHours(Number(event.target.value))}>
              {Array.from({ length: Math.max(maxHours, horas) }, (_, index) => index + 1).map(
                (value) => (
                  <option key={value} value={value} disabled={value > maxHours}>
                    {value} {value === 1 ? 'hora' : 'horas'}
                  </option>
                ),
              )}
            </select>
          </label>
        </fieldset>
        {(!guest || step === 2) && (
          <p>
            Total: <strong>{formatearSoles(total)}</strong> · Adelanto requerido:{' '}
            <strong>{formatearSoles(deposit)}</strong>
          </p>
        )}
        <p>
          {guest
            ? 'Al continuar al pago bloquearemos este horario durante 15 minutos y verás el contador. Puedes completar tus datos sin límite de tiempo. El adelanto se valida por el negocio; el cobro en línea todavía no está disponible.'
            : 'No se registra ningún pago. La reserva quedará pendiente de adelanto.'}
        </p>
        {retry && (
          <p>Si la conexión falló, reintenta esta misma solicitud para evitar duplicarla.</p>
        )}
        {(!available || maxHours < horas) && !retry && (
          <p role="alert">
            La disponibilidad cambió o no se puede verificar. Actualiza la agenda antes de reservar.
          </p>
        )}
        <p role="alert">{error}</p>
        {guest && step === 2 && !retry && (
          <button type="button" className="button" disabled={busy} onClick={() => setStep(1)}>
            Volver a mis datos
          </button>
        )}
        <button
          type="submit"
          className="button primary"
          disabled={busy || (!retry && (!available || maxHours < horas))}
        >
          {busy
            ? guest
              ? 'Bloqueando horario…'
              : 'Guardando…'
            : retry
              ? 'Reintentar misma solicitud'
              : guest
                ? step === 1
                  ? 'Continuar al horario'
                  : 'Continuar al pago'
                : 'Guardar reserva pendiente'}
        </button>
      </form>
    </Modal>
  );
}
