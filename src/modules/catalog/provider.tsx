'use client';
import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
export type Catalog = {
  business: { id: string; name: string };
  resources: {
    id: string;
    name: string;
    format: string | null;
    description: string;
    hourly_price_cents: number | null;
    deposit_per_hour_cents: number | null;
    deposit_fixed_cents: number | null;
    booking_increment_minutes: number | null;
    modalities: string[] | null;
  }[];
};
type Context = { data: Catalog | null; loading: boolean; error: string; refresh: () => void };
const CatalogContext = createContext<Context | null>(null);
export function CatalogProvider({
  children,
  businessId,
}: {
  children: ReactNode;
  businessId?: string;
}) {
  const [data, setData] = useState<Catalog | null>(null);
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
    fetch(`/api/v1/catalog${businessId ? `?businessId=${encodeURIComponent(businessId)}` : ''}`, {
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
  }, [revision, businessId]);
  return (
    <CatalogContext.Provider value={{ data, loading, error, refresh }}>
      {children}
    </CatalogContext.Provider>
  );
}
export function useCatalog() {
  const context = useContext(CatalogContext);
  if (!context) throw new Error('CatalogProvider requerido');
  return context;
}
