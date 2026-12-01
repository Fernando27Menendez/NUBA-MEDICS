'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { ETIQUETA_ESTADO, type EstadoCita } from '@/modules/citas/contratos';

export function Aviso({
  tipo = 'info',
  children,
}: {
  tipo?: 'info' | 'error' | 'exito' | 'alerta';
  children: ReactNode;
}) {
  return (
    <div className={`aviso ${tipo}`} role={tipo === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}

const COLOR: Record<EstadoCita, string> = {
  pendiente_pago: 'ambar',
  confirmada: 'verde',
  vencida: 'gris',
  cancelada: 'gris',
  pago_por_revisar: 'rojo',
  atendida: 'azul',
  no_asistio: 'rojo',
};
export function EstadoCitaInsignia({ estado }: { estado: EstadoCita }) {
  return <span className={`insignia ${COLOR[estado]}`}>{ETIQUETA_ESTADO[estado]}</span>;
}

/** Cuenta regresiva sincronizada con la hora del servidor (no con el reloj del equipo). */
export function CuentaRegresiva({
  venceEn,
  horaServidor,
  alTerminar,
}: {
  venceEn: string;
  horaServidor: string;
  alTerminar?: () => void;
}) {
  const [segundos, setSegundos] = useState<number | null>(null);
  useEffect(() => {
    const inicio = performance.now();
    const base = Date.parse(venceEn) - Date.parse(horaServidor);
    if (!Number.isFinite(base)) return;
    let avisado = false;
    const tick = () => {
      const s = Math.max(0, Math.ceil((base - (performance.now() - inicio)) / 1000));
      setSegundos(s);
      if (s === 0 && !avisado) {
        avisado = true;
        alTerminar?.();
      }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [venceEn, horaServidor, alTerminar]);
  return (
    <div className="cuenta-regresiva" role="timer" aria-live="off">
      <span>Tiempo para pagar</span>
      <strong>
        {segundos === null
          ? '…'
          : `${String(Math.floor(segundos / 60)).padStart(2, '0')}:${String(segundos % 60).padStart(2, '0')}`}
      </strong>
    </div>
  );
}

export function useJson<T>(url: string | null, revision = 0) {
  const [estado, setEstado] = useState<{
    data: T | null;
    error: string;
    status: number;
    cargando: boolean;
  }>({
    data: null,
    error: '',
    status: 0,
    cargando: true,
  });
  useEffect(() => {
    if (!url) return;
    const controlador = new AbortController();
    setEstado((e) => ({ ...e, cargando: true }));
    fetch(url, { cache: 'no-store', signal: controlador.signal })
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        setEstado({
          data: r.ok ? body.data : null,
          error: r.ok ? '' : (body.error ?? 'No se pudo cargar.'),
          status: r.status,
          cargando: false,
        });
      })
      .catch(() => {
        if (!controlador.signal.aborted)
          setEstado({
            data: null,
            error: 'No hay conexión. Inténtalo nuevamente.',
            status: 0,
            cargando: false,
          });
      });
    return () => controlador.abort();
  }, [url, revision]);
  return estado;
}

export async function enviarJson<T = unknown>(url: string, method: string, body: unknown) {
  const r = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(json.error ?? 'No se pudo completar la operación.');
  return json.data as T;
}
