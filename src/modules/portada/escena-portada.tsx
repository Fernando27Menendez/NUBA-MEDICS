'use client';
import { ChevronDown, CreditCard, Search, CalendarCheck } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { LogoCompleto } from '@/components/logo-nuba';

/**
 * Portada + búsqueda con transición al hacer scroll. Basada en «Hero scroll animation» de 21st.dev
 * (uilayout): la portada queda fija y se aleja (escala y gira) mientras la sección de búsqueda sube
 * encima y se endereza. Reimplementada con una variable CSS (--p, de 0 a 1) en lugar de la
 * librería motion, para no sumar dependencias. Con «reducir movimiento» no hay animación.
 */
export function EscenaPortada({ children }: { children: ReactNode }) {
  const escena = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = escena.current;
    if (!el) return;
    const reducir = window.matchMedia('(prefers-reduced-motion: reduce)');
    let cuadro = 0;
    const actualizar = () => {
      cuadro = 0;
      const recorrido = window.innerHeight * 0.85;
      const p = reducir.matches ? 1 : Math.min(1, Math.max(0, window.scrollY / recorrido));
      el.style.setProperty('--p', p.toFixed(4));
    };
    const programar = () => {
      if (!cuadro) cuadro = requestAnimationFrame(actualizar);
    };
    actualizar();
    window.addEventListener('scroll', programar, { passive: true });
    window.addEventListener('resize', programar);
    reducir.addEventListener('change', actualizar);
    return () => {
      cancelAnimationFrame(cuadro);
      window.removeEventListener('scroll', programar);
      window.removeEventListener('resize', programar);
      reducir.removeEventListener('change', actualizar);
    };
  }, []);

  return (
    <div ref={escena} className="escena">
      <section className="portada-hero" aria-labelledby="titulo-portada">
        <div className="portada-fondo" aria-hidden="true" />
        <div className="portada-contenido">
          <LogoCompleto ancho={220} animado />
          <h1 id="titulo-portada">
            Tu cita de salud, <span className="texto-degradado">sin vueltas</span>.
          </h1>
          <p className="portada-lema">
            Compara centros de salud en Puno, elige un horario libre y paga tu cita en un solo
            lugar.
          </p>
          <ul className="portada-puntos">
            <li>
              <Search size={18} aria-hidden="true" /> Precios totales a la vista
            </li>
            <li>
              <CalendarCheck size={18} aria-hidden="true" /> Horarios reales de cada centro
            </li>
            <li>
              <CreditCard size={18} aria-hidden="true" /> Pago seguro con Niubiz
            </li>
          </ul>
          <a className="boton primario grande-auto" href="#buscar">
            Buscar atención
          </a>
        </div>
        <a className="portada-desliza" href="#buscar" aria-label="Ir a la búsqueda">
          <span>Desliza</span>
          <ChevronDown size={20} aria-hidden="true" />
        </a>
      </section>
      <section id="buscar" className="portada-busqueda" aria-label="Buscar atención">
        <div className="contenido">{children}</div>
      </section>
    </div>
  );
}
