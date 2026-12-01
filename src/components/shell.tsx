'use client';
import Link from 'next/link';
import { cerrarSesionNegocio } from '@/modules/autenticacion/acciones';
import { SelectorPerfil } from './audience-switch';
import { usePathname } from 'next/navigation';
import {
  CalendarDays,
  ClipboardList,
  CircleDollarSign,
  SlidersHorizontal,
  ArrowUpRight,
  CircleHelp,
  Layers3,
  Radio,
  ChevronDown,
  PanelLeft,
} from 'lucide-react';
import { usarCatalogo } from '@/modules/catalogo/proveedor';
import { PRIMER_NEGOCIO } from '@/modules/catalogo/primer-negocio';
import type { ReactNode } from 'react';
const links = [
  { href: '/negocio', label: 'Agenda', icon: CalendarDays },
  { href: '/reservas', label: 'Reservas', icon: ClipboardList },
  { href: '/canchas', label: 'Canchas', icon: Layers3 },
  { href: '/pagos', label: 'Cobros', icon: CircleDollarSign },
  { href: '/configuracion', label: 'Configuración', icon: SlidersHorizontal },
];
export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="Reservania, inicio">
      <span className="brand-symbol">r</span>reservania<span className="brand-dot">.</span>
    </Link>
  );
}
export function Shell({
  children,
  account,
}: {
  children: ReactNode;
  account: { email: string; rol: string };
}) {
  const path = usePathname();
  const { data } = usarCatalogo();
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand />
        <div className="workspace">
          <span className="workspace-mark">
            <Layers3 size={19} />
          </span>
          <div>
            <strong>{data?.negocio.nombre ?? PRIMER_NEGOCIO.nombre}</strong>
            <span>{data ? 'Catálogo conectado' : 'Alta en preparación'}</span>
          </div>
          <ChevronDown size={14} />
        </div>
        <span className="nav-label">TU NEGOCIO</span>
        <nav aria-label="Navegación principal">
          {links.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={path === href ? 'page' : undefined}
              className={path === href ? 'active' : ''}
            >
              <Icon size={19} />
              {label}
              {href === '/negocio' && <span className="nav-dot" />}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="tip">
            <CircleHelp size={19} />
            <strong>Todo empieza con una cancha.</strong>
            <p>Organiza tus horarios y dale más tiempo a tu negocio.</p>
            <Link href="/configuracion">
              Preparar mi local <ArrowUpRight size={14} />
            </Link>
          </div>
          <div className="profile">
            <span className="avatar">RU</span>
            <div>
              <strong>{account.rol === 'propietario' ? 'Propietario' : 'Encargado'}</strong>
              <small style={{ overflowWrap: 'anywhere' }}>{account.email}</small>
            </div>
          </div>
        </div>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <div className="breadcrumb">
            <PanelLeft size={17} />
            <span>Mi negocio</span>
            <span>/</span>
            <strong>{links.find((l) => l.href === path)?.label ?? 'Panel'}</strong>
          </div>
          <div className="top-actions">
            <span className="sync">
              <Radio size={14} /> {data ? 'Catálogo conectado' : 'Conexión pendiente'}
            </span>
            <SelectorPerfil negocio />
            <form action={cerrarSesionNegocio}>
              <button className="button secondary small-button" type="submit">
                Cerrar sesión
              </button>
            </form>
          </div>
        </header>
        <div className="status-strip">
          <span className="status-dot" />
          Reservas y adelantos manuales. Cobros automáticos todavía no habilitados.
          <Link href="/configuracion">
            Conectar Supabase <ArrowUpRight size={12} />
          </Link>
        </div>
        <main className="main-content">{children}</main>
        <footer className="footer">
          <span>Reservania · Más juego, menos gestión.</span>
          <span>Hora del local · Lima, Perú</span>
        </footer>
      </div>
    </div>
  );
}
