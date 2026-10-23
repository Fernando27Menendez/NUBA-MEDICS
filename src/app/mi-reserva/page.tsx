'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { money } from '@/modules/bookings/domain';
import { HoldCountdown } from '@/modules/booking-web/hold-countdown';
import { CheckoutSteps } from '@/modules/booking-web/checkout-steps';
type Result = {
  id: string;
  business: string;
  resource: string;
  status: string;
  starts_at: string;
  ends_at: string;
  expires_at: string;
  server_now?: string;
  total_cents: number;
  deposit_due_cents: number;
};
export default function Page() {
  const [data, setData] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [copy, setCopy] = useState('');
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const id = params.get('id'),
      token = params.get('key');
    const controller = new AbortController();
    async function load() {
      if (document.hidden) return;
      if (!id || !token) {
        setError('Abre el enlace privado completo que recibiste al reservar.');
        return;
      }
      try {
        const response = await fetch('/api/v1/guest-bookings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, token }),
          signal: controller.signal,
        });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        setData(body.data);
        setError('');
      } catch (e) {
        if (!controller.signal.aborted) {
          setData(null);
          setError(e instanceof Error ? e.message : 'No se pudo consultar.');
        }
      }
    }
    void load();
    const timer = setInterval(load, 15000);
    document.addEventListener('visibilitychange', load);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', load);
    };
  }, []);
  const display = (value: string) =>
    new Intl.DateTimeFormat('es-PE', {
      timeZone: 'America/Lima',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value));
  return (
    <main className="guest-tracking panel">
      <Link href="/">← Ver negocios</Link>
      <CheckoutSteps step={3} />
      <h1>Adelanto de tu reserva</h1>
      {error && <p role="alert">{error}</p>}
      {!data && !error && <p>Cargando tu reserva…</p>}
      {data && (
        <>
          <h2>{data.business}</h2>
          <p>{data.resource}</p>
          <p>
            {display(data.starts_at)} – {display(data.ends_at)}
          </p>
          <strong>
            {
              (
                {
                  pending_deposit: 'Pendiente de adelanto',
                  confirmed: 'Confirmada',
                  expired: 'El plazo de reserva venció',
                  cancelled: 'Cancelada',
                } as Record<string, string>
              )[data.status]
            }
          </strong>
          <p>
            Total: {money(data.total_cents)} · Adelanto: {money(data.deposit_due_cents)}
          </p>
          {data.status === 'pending_deposit' && (
            <>
              <HoldCountdown expiresAt={data.expires_at} serverNow={data.server_now} />
              <h2>Completa el adelanto de {money(data.deposit_due_cents)}</h2>
              <p>
                El horario se guarda hasta {display(data.expires_at)}. Si el negocio no confirma el
                adelanto antes de esa hora, se liberará.
              </p>
              <p>
                Pago en línea pendiente de configuración. Coordina el adelanto directamente con el
                negocio y solicita su validación dentro del plazo. Esta pantalla no cobra ni recibe
                comprobantes todavía. No pagues una reserva vencida.
              </p>
            </>
          )}
          {data.status === 'confirmed' && (
            <p>
              Adelanto validado por el negocio. Saldo pendiente:{' '}
              {money(data.total_cents - data.deposit_due_cents)}.
            </p>
          )}
          <p>
            Guarda este enlace privado para volver a consultar. Quien lo tenga podrá ver el estado
            de esta reserva.
          </p>
          <button
            className="button primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(window.location.href);
                setCopy('Enlace copiado.');
              } catch {
                setCopy('Copia el enlace completo desde la barra del navegador.');
              }
            }}
          >
            Copiar enlace privado
          </button>
          <p role="status">{copy}</p>
        </>
      )}
    </main>
  );
}
