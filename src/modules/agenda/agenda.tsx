'use client';
import { useState } from 'react';
import { useCatalog, type Catalog } from '@/modules/catalog/provider';
import { CatalogStatus } from '@/modules/catalog/status';
import { limaToday, type Slot, type Booking } from '@/modules/bookings/contracts';
import { money } from '@/modules/bookings/domain';
import { CheckoutSteps } from '@/modules/booking-web/checkout-steps';
import { Modal } from '@/components/ui';
import { useAgenda } from './use-agenda';
import { addDays, mondayOf, weekDays, formatDay } from './dates';

const labels = {
  free: 'Libre',
  pending: 'Pendiente de adelanto',
  occupied: 'Ocupada',
  past: 'Hora pasada',
};
const sport = (value: string) =>
  value === 'volleyball' ? 'Vóley' : value === 'football_5' ? 'Fútbol 5' : value;
const time = (value: string) =>
  new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(value));
type Resource = Catalog['resources'][number];

export function Agenda({ admin = true }: { admin?: boolean }) {
  const { data } = useCatalog();
  const [date, setDate] = useState(limaToday);
  const [resourceId, setResourceId] = useState('');
  const resource = data?.resources.find((item) => item.id === resourceId) ?? data?.resources[0];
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
      <CatalogStatus />
      {data && (
        <>
          <div className="agenda-controls">
            <div className="week-navigation">
              <button
                type="button"
                className="button secondary small-button"
                aria-label="Semana anterior"
                onClick={() => setDate(addDays(date, -7))}
              >
                ←
              </button>
              <button
                type="button"
                className="button secondary small-button"
                onClick={() => setDate(limaToday())}
              >
                Hoy
              </button>
              <button
                type="button"
                className="button secondary small-button"
                aria-label="Semana siguiente"
                onClick={() => setDate(addDays(date, 7))}
              >
                →
              </button>
            </div>
            <label>
              Ir a una fecha
              <input
                aria-label="Fecha de la agenda"
                type="date"
                value={date}
                onChange={(event) => {
                  if (event.target.value) setDate(event.target.value);
                }}
              />
            </label>
            <label>
              Cancha
              <select
                value={resource?.id ?? ''}
                onChange={(event) => setResourceId(event.target.value)}
              >
                {data.resources.map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {resource ? (
            <DayAgenda
              key={`${resource.id}:${mondayOf(date)}`}
              resource={resource}
              date={date}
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

function DayAgenda({
  resource,
  date,
  admin,
  onDateChange,
}: {
  resource: Resource;
  date: string;
  admin: boolean;
  onDateChange: (date: string) => void;
}) {
  const { snapshot, error, live, refresh } = useAgenda(resource.id, mondayOf(date), admin);
  const [selected, setSelected] = useState<{ slot: Slot; date: string } | null>(null);
  const [cancel, setCancel] = useState<Booking | null>(null);
  const [payment, setPayment] = useState<Booking | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const days = weekDays(date);
  const slots = snapshot?.availability[selected?.date ?? date]?.slots ?? [];
  const hours = [
    ...new Set(
      Object.values(snapshot?.availability ?? {}).flatMap((day) =>
        day.slots.map((slot) => slot.hour),
      ),
    ),
  ].sort((a, b) => a - b);
  const bookings =
    snapshot?.bookings.filter(
      (item) =>
        item.resource_id === resource.id &&
        item.starts_at >= new Date(`${date}T00:00:00-05:00`).toISOString() &&
        item.starts_at < new Date(`${addDays(date, 1)}T00:00:00-05:00`).toISOString(),
    ) ?? [];
  const start = selected
    ? slots.findIndex((item) => item.starts_at === selected.slot.starts_at)
    : -1;
  let maxHours = 0;
  if (start >= 0)
    for (let index = start; index < slots.length && slots[index].state === 'free'; index++)
      maxHours++;
  async function cancelBooking() {
    if (!cancel) return;
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/v1/bookings', {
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
          <h2>{resource.name}</h2>
        </div>
        <p aria-live="polite">
          Día seleccionado
          <br />
          <strong>
            {formatDay(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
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
            <span className="slot-free">Libre</span>
            <span className="slot-pending">Pendiente de adelanto</span>
            <span className="slot-occupied">Ocupada</span>
          </div>
          {!hours.length ? (
            <p className="panel">El local no tiene horarios de atención esta semana.</p>
          ) : (
            <div
              className="week-table-scroll"
              role="region"
              aria-label="Horario semanal, desplaza horizontalmente para ver todos los días"
              tabIndex={0}
            >
              <table className="week-table">
                <caption>Horario semanal de {resource.name} · Hora de Perú</caption>
                <thead>
                  <tr>
                    <th scope="col">Horas</th>
                    {days.map((day) => (
                      <th scope="col" key={day} className={day === date ? 'selected-day' : ''}>
                        <button
                          type="button"
                          aria-pressed={day === date}
                          onClick={() => onDateChange(day)}
                          aria-label={`Ver ${formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}`}
                        >
                          <span>{formatDay(day, { weekday: 'long' })}</span>
                          <strong>{formatDay(day, { day: '2-digit', month: '2-digit' })}</strong>
                          {day === limaToday() && <small>Hoy</small>}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {hours.map((hour) => (
                    <tr key={hour}>
                      <th scope="row">
                        {String(hour).padStart(2, '0')}:00 – {String(hour + 1).padStart(2, '0')}:00
                      </th>
                      {days.map((day) => {
                        const slot = snapshot.availability[day]?.slots.find(
                          (item) => item.hour === hour,
                        );
                        return (
                          <td key={day} className={day === date ? 'selected-day' : ''}>
                            {slot ? (
                              <button
                                type="button"
                                className={`week-slot slot-${slot.state}`}
                                disabled={slot.state !== 'free'}
                                aria-label={`${formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}, ${time(slot.starts_at)} a ${time(slot.ends_at)}, ${labels[slot.state]}`}
                                onClick={() => {
                                  onDateChange(day);
                                  setMessage('');
                                  setSelected({ slot, date: day });
                                }}
                              >
                                {slot.state === 'pending' ? 'Pendiente' : labels[slot.state]}
                              </button>
                            ) : (
                              <span className="closed-slot">Cerrado</span>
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
            <section className="panel booking-list">
              <h2>Reservas del {formatDay(date, { day: 'numeric', month: 'long' })}</h2>
              {!bookings.length ? (
                <p>No hay reservas registradas para esta cancha y fecha.</p>
              ) : (
                bookings.map((booking) => (
                  <article key={booking.id}>
                    <div>
                      <strong>
                        {time(booking.starts_at)} – {time(booking.ends_at)} ·{' '}
                        {booking.customer_name}
                      </strong>
                      <p>
                        {sport(booking.modality)} · {booking.customer_phone}
                      </p>
                      {booking.booking_payments && (
                        <p>
                          Adelanto validado: {money(booking.booking_payments.amount_cents)} ·{' '}
                          {booking.booking_payments.method === 'cash'
                            ? 'Efectivo'
                            : booking.booking_payments.method === 'card'
                              ? 'Tarjeta'
                              : booking.booking_payments.method === 'transfer'
                                ? 'Transferencia'
                                : 'Yape'}{' '}
                          · Saldo por cobrar:{' '}
                          {money(booking.total_cents - booking.booking_payments.amount_cents)}
                        </p>
                      )}
                      <p>
                        {booking.status === 'expired'
                          ? 'Vencida'
                          : booking.status === 'cancelled'
                            ? 'Cancelada'
                            : booking.status === 'confirmed'
                              ? 'Confirmada'
                              : 'Pendiente de adelanto'}{' '}
                        · Total {money(booking.total_cents)} · Adelanto requerido{' '}
                        {money(booking.deposit_due_cents)}
                      </p>
                    </div>
                    {booking.status === 'pending_deposit' && (
                      <div className="booking-actions">
                        <button
                          type="button"
                          className="button primary small-button"
                          onClick={() => setPayment(booking)}
                        >
                          Validar adelanto
                        </button>
                        <button
                          className="button secondary small-button"
                          onClick={() => {
                            setMessage('');
                            setCancel(booking);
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
        <BookingForm
          resource={resource}
          guest={!admin}
          date={selected.date}
          slot={selected.slot}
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
        <DepositForm
          booking={payment}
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
          {cancel?.customer_name} · {cancel && time(cancel.starts_at)}
        </p>
        <p role="status">{message}</p>
        <button type="button" className="button primary" disabled={busy} onClick={cancelBooking}>
          {busy ? 'Cancelando…' : 'Confirmar cancelación'}
        </button>
      </Modal>
    </>
  );
}

function DepositForm({
  booking,
  onClose,
  onSaved,
}: {
  booking: Booking;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [method, setMethod] = useState('yape');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState<Record<string, unknown> | null>(null);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = retry ?? {
      id: booking.id,
      action: 'verify_deposit',
      method,
      reference: form.get('reference') ?? '',
      verified: form.get('verified') === 'on',
      requestId: crypto.randomUUID(),
    };
    setBusy(true);
    setError('');
    setRetry(payload);
    try {
      const response = await fetch('/api/v1/bookings', {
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
      description={`${booking.customer_name} · ${time(booking.starts_at)} – ${time(booking.ends_at)}`}
    >
      <form className="booking-form" onSubmit={submit}>
        <p>
          Adelanto recibido: <strong>{money(booking.deposit_due_cents)}</strong>
        </p>
        <p>
          Saldo después del adelanto:{' '}
          <strong>{money(booking.total_cents - booking.deposit_due_cents)}</strong>
        </p>
        <fieldset disabled={busy || !!retry}>
          <label>
            Medio de pago
            <select value={method} onChange={(event) => setMethod(event.target.value)}>
              <option value="yape">Yape</option>
              <option value="cash">Efectivo</option>
              <option value="transfer">Transferencia</option>
              <option value="card">Tarjeta (cobro externo)</option>
            </select>
          </label>
          <label>
            {method === 'cash' ? 'Referencia (opcional)' : 'Número de operación o referencia'}
            <input
              name="reference"
              required={method !== 'cash'}
              maxLength={120}
              autoComplete="off"
            />
          </label>
          <label className="payment-ack">
            <input type="checkbox" name="verified" required />
            He comprobado que recibimos {money(booking.deposit_due_cents)} para esta reserva.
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

function BookingForm({
  guest = false,
  resource,
  date,
  slot,
  maxHours,
  available,
  onClose,
  onSaved,
}: {
  resource: Resource;
  guest?: boolean;
  date: string;
  slot: Slot;
  maxHours: number;
  available: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [hours, setHours] = useState(1);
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
      resourceId: resource.id,
      date,
      startHour: slot.hour,
      hours,
      modality: form.get('modality'),
      customerName: form.get('customerName'),
      customerPhone: form.get('customerPhone'),
      ...(guest
        ? {
            token:
              crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', ''),
          }
        : { requestId: crypto.randomUUID() }),
    };
    setBusy(true);
    setError('');
    setRetry(payload);
    try {
      const response = await fetch(guest ? '/api/v1/guest-bookings' : '/api/v1/bookings', {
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
  const total = (resource.hourly_price_cents ?? 0) * hours;
  const deposit = resource.deposit_fixed_cents ?? (resource.deposit_per_hour_cents ?? 0) * hours;
  return (
    <Modal
      open
      onClose={() => {
        if (!busy) onClose();
      }}
      title={guest ? 'Reservar sin cuenta' : 'Registrar reserva'}
      description={`${resource.name} · ${date} · Desde ${time(slot.starts_at)}`}
    >
      {guest && <CheckoutSteps step={step} />}
      <form className="booking-form" onSubmit={submit}>
        <fieldset disabled={busy || !!retry} hidden={guest && step !== 1}>
          <label>
            Nombre del cliente
            <input
              name="customerName"
              autoComplete={guest ? 'name' : 'off'}
              required
              minLength={2}
              maxLength={120}
            />
          </label>
          <label>
            Teléfono de contacto
            <input
              name="customerPhone"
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
            <select name="modality" required>
              {resource.modalities?.map((value) => (
                <option key={value} value={value}>
                  {sport(value)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Duración
            <select value={hours} onChange={(event) => setHours(Number(event.target.value))}>
              {Array.from({ length: Math.max(maxHours, hours) }, (_, index) => index + 1).map(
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
            Total: <strong>{money(total)}</strong> · Adelanto requerido:{' '}
            <strong>{money(deposit)}</strong>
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
        {(!available || maxHours < hours) && !retry && (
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
          disabled={busy || (!retry && (!available || maxHours < hours))}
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
