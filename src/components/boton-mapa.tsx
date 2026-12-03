import { useId } from 'react';

/**
 * Botón con el ícono de Google Maps. Abre el enlace guardado en Supabase para la sede
 * (sedes.url_mapa) en una pestaña nueva. Si la sede no tiene enlace, no se muestra.
 */
export function BotonMapa({
  url,
  lugar,
  compacto = false,
}: {
  url: string | null | undefined;
  lugar: string;
  compacto?: boolean;
}) {
  const destino = url && /^https:\/\//.test(url) ? url : null;
  if (!destino) return null;
  return (
    <a
      className={`boton-mapa${compacto ? ' compacto' : ''}`}
      href={destino}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Ver ${lugar} en Google Maps (se abre en otra pestaña)`}
      title="Ver en Google Maps"
    >
      <IconoGoogleMaps />
      {!compacto && <span>Ver en Google Maps</span>}
    </a>
  );
}

/** Marcador de Google Maps en sus cuatro colores. */
function IconoGoogleMaps() {
  const id = `pin-${useId().replace(/:/g, '')}`;
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <defs>
        <clipPath id={id}>
          <path d="M12 1.5C7.6 1.5 4 5 4 9.4c0 5.6 6.6 12.3 7.3 13 .4.4 1 .4 1.4 0 .7-.7 7.3-7.4 7.3-13C20 5 16.4 1.5 12 1.5Z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <polygon points="12,9.4 4,1 12,1" fill="#1a73e8" />
        <polygon points="12,9.4 4,1 4,9.4" fill="#4285f4" />
        <polygon points="12,9.4 12,1 20,1 20,6" fill="#ea4335" />
        <polygon points="12,9.4 4,9.4 4,16 9,18" fill="#fbbc04" />
        <polygon points="12,9.4 20,6 20,24 9,24 9,18" fill="#34a853" />
      </g>
      <circle cx="12" cy="9.4" r="2.9" fill="#fff" />
    </svg>
  );
}
