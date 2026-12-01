'use client';
import { useState } from 'react';
import { Aviso, enviarJson } from '@/components/comun';

type Sesion = { checkoutJs: string; configuracion: Record<string, string | undefined> };
type Checkout = { configure: (c: Record<string, unknown>) => void; open: () => void };
declare global {
  interface Window {
    VisanetCheckout?: Checkout;
  }
}

function cargarScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    if (window.VisanetCheckout) return resolve();
    const existente = document.querySelector<HTMLScriptElement>(`script[data-niubiz]`);
    const script = existente ?? document.createElement('script');
    script.addEventListener('load', () => resolve(), { once: true });
    script.addEventListener(
      'error',
      () => reject(new Error('No se pudo cargar el formulario de pago.')),
      {
        once: true,
      },
    );
    if (!existente) {
      script.src = src;
      script.dataset.niubiz = 'true';
      document.body.appendChild(script);
    }
  });
}

/**
 * Abre el formulario de Niubiz. Los datos de tarjeta se ingresan en el formulario de la
 * pasarela, nunca en NUBA. Niubiz envía el resultado a /api/v1/pagos/niubiz/respuesta.
 */
export function BotonNiubiz({ citaId, etiqueta }: { citaId: string; etiqueta: string }) {
  const [estado, setEstado] = useState<'listo' | 'abriendo'>('listo');
  const [error, setError] = useState('');
  async function pagar() {
    setError('');
    setEstado('abriendo');
    try {
      const sesion = await enviarJson<Sesion>('/api/v1/pagos/sesion', 'POST', { citaId });
      await cargarScript(sesion.checkoutJs);
      if (!window.VisanetCheckout) throw new Error('El formulario de pago no está disponible.');
      const config = Object.fromEntries(
        Object.entries(sesion.configuracion).filter(([, v]) => v !== undefined),
      );
      window.VisanetCheckout.configure(config);
      window.VisanetCheckout.open();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo abrir el pago.');
    } finally {
      setEstado('listo');
    }
  }
  return (
    <div className="acciones-columna">
      <button className="boton primario grande" onClick={pagar} disabled={estado === 'abriendo'}>
        {estado === 'abriendo' ? 'Abriendo pago seguro…' : etiqueta}
      </button>
      <p className="nota">
        Pago con tarjeta procesado por Niubiz. NUBA no almacena los datos de tu tarjeta.
      </p>
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  );
}
