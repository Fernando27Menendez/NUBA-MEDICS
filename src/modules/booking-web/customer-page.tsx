'use client';
import { Brand } from '@/components/shell';
import Link from 'next/link';
import { AudienceSwitch } from '@/components/audience-switch';
import { Courts } from '@/modules/catalog/courts';
import { Agenda } from '@/modules/agenda/agenda';
import { useCatalog } from '@/modules/catalog/provider';
export function CustomerPage() {
  const { data } = useCatalog();
  return (
    <div className="customer-page">
      <header className="customer-nav">
        <Brand />
        <AudienceSwitch />
        <div className="customer-access">
          <Link href="/iniciar-sesion">Iniciar sesión</Link>
          <Link className="button primary small-button" href="/registrarse">
            Registrarse
          </Link>
        </div>
      </header>
      <main>
        <section className="customer-hero">
          <div>
            <div className="eyebrow">RESERVAS DE CANCHA</div>
            <Link href="/">← Todos los negocios</Link>
            <h1>{data?.business.name ?? 'Consulta el negocio'}</h1>
            <p>Elige tu cancha y horario. No necesitas iniciar sesión para reservar.</p>
          </div>
        </section>
        <Courts />
        <Agenda admin={false} />
      </main>
      <footer className="customer-footer">
        <Brand />
        <span>Reservas en preparación</span>
      </footer>
    </div>
  );
}
