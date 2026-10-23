'use client';
import { Database } from 'lucide-react';
import { useCatalog } from './provider';
import { Loading, Notice } from '@/components/ui';
export function CatalogStatus() {
  const { loading, error, refresh } = useCatalog();
  if (loading) return <Loading />;
  if (!error) return null;
  return (
    <section className="panel">
      <span className="large-icon">
        <Database size={25} />
      </span>
      <h2>Catálogo no disponible</h2>
      <Notice>{error}</Notice>
      <p>
        No se muestran canchas, tarifas ni disponibilidad sin una lectura válida de la base de
        datos.
      </p>
      <button className="button secondary" onClick={refresh}>
        Volver a consultar
      </button>
    </section>
  );
}
