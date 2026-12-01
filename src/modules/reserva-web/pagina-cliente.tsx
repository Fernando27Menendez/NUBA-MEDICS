'use client';
import { Brand } from '@/components/shell';
import Link from 'next/link';
import { SelectorPerfil } from '@/components/audience-switch';
import { Canchas } from '@/modules/catalogo/canchas';
import { Agenda } from '@/modules/agenda/agenda';
import { usarCatalogo } from '@/modules/catalogo/proveedor';
export function PaginaCliente() {
  const { data } = usarCatalogo();
  return (
    <div className="customer-page">
      <header className="customer-nav">
        <Brand />
        <SelectorPerfil />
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
            <h1>{data?.negocio.nombre ?? 'Consulta el negocio'}</h1>
            <p>Elige tu cancha y horario. No necesitas iniciar sesión para reservar.</p>
          </div>
        </section>
        <Canchas />
        <Agenda admin={false} />
      </main>
      <footer className="customer-footer">
        <Brand />
        <span>Reservas en preparación</span>
      </footer>
    </div>
  );
}
