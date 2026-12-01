import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Marca } from '@/components/marca';
import { membresiaCentro, usuarioActual } from '@/lib/sesion';
import { cerrarSesion } from '@/modules/autenticacion/acciones';
export const dynamic = 'force-dynamic';

export default async function LayoutPanel({ children }: { children: React.ReactNode }) {
  const sesion = await usuarioActual();
  // Falla cerrado: sin identidad o membresía verificada no se muestra el panel.
  const miembro = sesion
    ? await membresiaCentro(sesion.db, sesion.user.id).catch(() => null)
    : null;
  if (!sesion || !miembro) redirect('/centro/acceso');
  return (
    <div className="sitio panel">
      <header className="cabecera">
        <Marca />
        <span className="centro-actual">
          {miembro.centro} · {miembro.rol === 'administrador' ? 'Administración' : 'Recepción'}
        </span>
        <nav aria-label="Panel del centro">
          <Link href="/panel">Agenda</Link>
          <Link href="/panel/liquidacion">Liquidación</Link>
          <form action={cerrarSesion}>
            <input type="hidden" name="destino" value="/centro/acceso" />
            <button className="boton secundario chico" type="submit">
              Salir
            </button>
          </form>
        </nav>
      </header>
      <main className="contenido">{children}</main>
    </div>
  );
}
