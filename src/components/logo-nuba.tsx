import { useId } from 'react';

// Logo de NUBA vectorizado: anillo abierto, nube y corazón con degradado coral → violeta → azul,
// y la palabra «nuba» en trazo redondeado. La palabra usa currentColor para verse en ambos temas.

export const DEGRADADO_NUBA = ['#f2705e', '#b479b4', '#5a8fdb'] as const;

function Simbolo({ id }: { id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="28" y1="40" x2="172" y2="160">
          <stop offset="0" stopColor={DEGRADADO_NUBA[0]} />
          <stop offset="0.55" stopColor={DEGRADADO_NUBA[1]} />
          <stop offset="1" stopColor={DEGRADADO_NUBA[2]} />
        </linearGradient>
      </defs>
      <g fill="none" stroke={`url(#${id})`} strokeLinecap="round" strokeLinejoin="round">
        {/* Anillo abierto a los lados, donde asoma la nube */}
        <path
          className="logo-anillo"
          pathLength={1}
          d="M32.3 75.4A72 72 0 0 1 167.7 75.4"
          strokeWidth="10"
        />
        <path
          className="logo-anillo"
          pathLength={1}
          d="M167.7 124.6A72 72 0 0 1 32.3 124.6"
          strokeWidth="10"
        />
        {/* Nube: tres lóbulos y base, abierta donde entra el trazo del corazón */}
        <path
          className="logo-nube"
          pathLength={1}
          d="M124 120H145A22 22 0 1 0 130 82A30 30 0 0 0 70 82A22 22 0 1 0 55 120H92"
          strokeWidth="10"
        />
        {/* Corazón con su trazo que baja a la base de la nube */}
        <path
          className="logo-corazon"
          pathLength={1}
          d="M100 104C88 96 85 85 92 81C96 79 99 82 100 85C101 82 104 79 108 81C115 85 112 96 100 104Q94 110 92 120"
          strokeWidth="8"
        />
      </g>
    </>
  );
}

function Palabra() {
  return (
    <g
      fill="none"
      stroke="currentColor"
      strokeWidth="14"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 110V56M12 84A30 28 0 0 1 72 84V110" />
      <path d="M98 56V82A30 28 0 0 0 158 82M158 56V110" />
      <path d="M184 12V110" />
      <ellipse cx="214" cy="83" rx="30" ry="27" />
      <ellipse cx="292" cy="83" rx="30" ry="27" />
      <path d="M322 56V110" />
    </g>
  );
}

/** Solo el símbolo (anillo, nube y corazón). */
export function IconoNuba({ tamano = 40, titulo = 'NUBA' }: { tamano?: number; titulo?: string }) {
  const id = `nuba-degradado-${useId().replace(/:/g, '')}`;
  return (
    <svg viewBox="20 20 160 160" width={tamano} height={tamano} role="img" aria-label={titulo}>
      <Simbolo id={id} />
    </svg>
  );
}

/** Símbolo y palabra en línea, para la cabecera. */
export function LogoHorizontal({ alto = 36 }: { alto?: number }) {
  const id = `nuba-degradado-${useId().replace(/:/g, '')}`;
  return (
    <svg
      viewBox="0 0 560 170"
      height={alto}
      width={(alto * 560) / 170}
      role="img"
      aria-label="NUBA"
    >
      <g transform="translate(-15 -15)">
        <Simbolo id={id} />
      </g>
      <g transform="translate(200 30)">
        <Palabra />
      </g>
    </svg>
  );
}

/** Logo completo apilado: símbolo, palabra y «salud & bienestar». */
export function LogoCompleto({
  ancho = 280,
  animado = false,
}: {
  ancho?: number;
  animado?: boolean;
}) {
  const id = `nuba-degradado-${useId().replace(/:/g, '')}`;
  return (
    <svg
      viewBox="0 0 340 400"
      width={ancho}
      height={(ancho * 400) / 340}
      role="img"
      aria-label="NUBA, salud y bienestar"
      className={animado ? 'logo-animado' : undefined}
    >
      <g transform="translate(70 0)">
        <Simbolo id={id} />
      </g>
      <g transform="translate(4 210) scale(0.98)">
        <Palabra />
      </g>
      <text
        x="170"
        y="372"
        textAnchor="middle"
        fill="currentColor"
        style={{ font: '500 30px var(--fuente)', letterSpacing: '0.04em' }}
      >
        salud &amp; bienestar
      </text>
    </svg>
  );
}
