import Link from 'next/link';
import { MapPin } from 'lucide-react';
import { Marca } from '@/components/marca';
import { usuarioActual } from '@/lib/sesion';
import { cerrarSesion } from '@/modules/autenticacion/acciones';
export const dynamic = 'force-dynamic';

export default async function LayoutPublico({ children }: { children: React.ReactNode }) {
  const sesion = await usuarioActual();
  return (
    <div className="sitio">
      <header className="cabecera">
        <Marca />
        <nav aria-label="Principal">
          <Link href="/">Buscar atención</Link>
          <Link href="/cercanos" className="enlace-cercanos">
            <MapPin size={16} aria-hidden="true" /> Buscar cercanos
          </Link>
          {sesion ? (
            <>
              <Link href="/mis-citas">Mis citas</Link>
              <Link href="/perfil">Mi perfil</Link>
              <form action={cerrarSesion}>
                <input type="hidden" name="destino" value="/" />
                <button className="boton secundario chico" type="submit">
                  Salir
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/iniciar-sesion">Iniciar sesión</Link>
              <Link href="/registrarse" className="boton primario chico">
                Crear cuenta
              </Link>
            </>
          )}
        </nav>
      </header>
      <main className="contenido">{children}</main>
      <footer className="pie">
        <p>
          <strong>¿Es una emergencia?</strong> No esperes una cita: acude al servicio de emergencia
          más cercano o llama al <a href="tel:106">106 (SAMU)</a>.
        </p>
        <p>
          NUBA coordina la reserva y el pago. La atención médica es responsabilidad del
          establecimiento elegido.
        </p>
        <p>
          <Link href="/centro/acceso">Acceso para centros de salud</Link>
        </p>
      </footer>
    </div>
  );
}
