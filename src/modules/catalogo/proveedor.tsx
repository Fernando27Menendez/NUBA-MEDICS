'use client';
import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
export type Catalogo = {
  negocio: { id: string; nombre: string };
  recursos: {
    id: string;
    nombre: string;
    formato: string | null;
    descripcion: string;
    precio_hora_centimos: number | null;
    adelanto_hora_centimos: number | null;
    adelanto_fijo_centimos: number | null;
    incremento_reserva_minutos: number | null;
    modalidades: string[] | null;
  }[];
};
type Context = { data: Catalogo | null; loading: boolean; error: string; refresh: () => void };
const ContextoCatalogo = createContext<Context | null>(null);
export function ProveedorCatalogo({
  children,
  negocioId,
}: {
  children: ReactNode;
  negocioId?: string;
}) {
  const [data, setData] = useState<Catalogo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((v) => v + 1), []);
  useEffect(() => {
    // Retira exclusivamente la antigua persistencia ficticia de Reservania.
    try {
      localStorage.removeItem('nuba-demo-v1');
    } catch {}
    const controller = new AbortController();
    setLoading(true);
    setData(null);
    setError('');
    fetch(`/api/v1/catalogo${negocioId ? `?negocioId=${encodeURIComponent(negocioId)}` : ''}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok)
          throw new Error(body.error?.message || 'No se pudo consultar el negocio.');
        setData(body.data);
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setError(e instanceof Error ? e.message : 'No se pudo consultar el negocio.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision, negocioId]);
  return (
    <ContextoCatalogo.Provider value={{ data, loading, error, refresh }}>
      {children}
    </ContextoCatalogo.Provider>
  );
}
export function usarCatalogo() {
  const context = useContext(ContextoCatalogo);
  if (!context) throw new Error('ProveedorCatalogo requerido');
  return context;
}
