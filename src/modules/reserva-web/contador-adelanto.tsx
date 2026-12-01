'use client';
import { useEffect, useState } from 'react';

export function segundosRestantes(expires: string, horaServidor: string, milisegundosTranscurridos: number) {
  return Math.max(0, Math.ceil((Date.parse(expires) - Date.parse(horaServidor) - milisegundosTranscurridos) / 1000));
}
export function ContadorAdelanto({ venceEn, horaServidor }: { venceEn: string; horaServidor?: string }) {
  const [seconds, setSeconds] = useState<number | null>(null);
  useEffect(() => {
    if (
      !horaServidor ||
      !Number.isFinite(Date.parse(horaServidor)) ||
      !Number.isFinite(Date.parse(venceEn))
    ) {
      setSeconds(null);
      return;
    }
    const start = performance.now();
    const update = () =>
      setSeconds(segundosRestantes(venceEn, horaServidor, performance.now() - start));
    update();
    const interval = setInterval(update, 250);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', update);
    };
  }, [venceEn, horaServidor]);
  return (
    <section className="hold-countdown" aria-label="Tiempo restante para el adelanto">
      <span>Tiempo restante para el adelanto</span>
      <strong role="timer" aria-live="off">
        {seconds === null
          ? 'Sincronizando…'
          : `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`}
      </strong>
      <p>
        {seconds === 0
          ? 'El plazo terminó. Estamos consultando el estado; no realices un pago mientras no esté confirmado.'
          : 'Este plazo pertenece solo a esta reserva. Puedes seguir navegando; recargar no lo reinicia.'}
      </p>
    </section>
  );
}
