'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatearSoles } from '@/modules/reservas/dominio';
import { ContadorAdelanto } from '@/modules/reserva-web/contador-adelanto';
import { PasosReserva } from '@/modules/reserva-web/pasos-reserva';
type Result = {
  id: string;
  negocio: string;
  recurso: string;
  estado: string;
  inicio: string;
  fin: string;
  vence_en: string;
  hora_servidor?: string;
  total_centimos: number;
  adelanto_requerido_centimos: number;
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
        const response = await fetch('/api/v1/reservas-invitado', {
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
      <PasosReserva step={3} />
      <h1>Adelanto de tu reserva</h1>
      {error && <p role="alert">{error}</p>}
      {!data && !error && <p>Cargando tu reserva…</p>}
      {data && (
        <>
          <h2>{data.negocio}</h2>
          <p>{data.recurso}</p>
          <p>
            {display(data.inicio)} – {display(data.fin)}
          </p>
          <strong>
            {
              (
                {
                  pendiente_adelanto: 'Pendiente de adelanto',
                  confirmada: 'Confirmada',
                  vencida: 'El plazo de reserva venció',
                  cancelada: 'Cancelada',
                } as Record<string, string>
              )[data.estado]
            }
          </strong>
          <p>
            Total: {formatearSoles(data.total_centimos)} · Adelanto: {formatearSoles(data.adelanto_requerido_centimos)}
          </p>
          {data.estado === 'pendiente_adelanto' && (
            <>
              <ContadorAdelanto venceEn={data.vence_en} horaServidor={data.hora_servidor} />
              <h2>Completa el adelanto de {formatearSoles(data.adelanto_requerido_centimos)}</h2>
              <p>
                El horario se guarda hasta {display(data.vence_en)}. Si el negocio no confirma el
                adelanto antes de esa hora, se liberará.
              </p>
              <p>
                Pago en línea pendiente de configuración. Coordina el adelanto directamente con el
                negocio y solicita su validación dentro del plazo. Esta pantalla no cobra ni recibe
                comprobantes todavía. No pagues una reserva vencida.
              </p>
            </>
          )}
          {data.estado === 'confirmada' && (
            <p>
              Adelanto validado por el negocio. Saldo pendiente:{' '}
              {formatearSoles(data.total_centimos - data.adelanto_requerido_centimos)}.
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
