/**
 * Abre la ubicación de la sede en Google Maps (pestaña nueva). La URL viene de sedes.url_mapa
 * en Supabase; si la sede no tiene enlace, no se muestra nada.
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
  if (!url || !/^https:\/\//.test(url)) return null;
  return (
    <a
      className={`boton-mapa${compacto ? ' compacto' : ''}`}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Ver ${lugar} en Google Maps (se abre en otra pestaña)`}
      title="Ver en Google Maps"
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path
          d="M12 2.5c-3.9 0-7 3-7 6.9 0 5.1 6.1 11.4 6.4 11.7.3.3.9.3 1.2 0 .3-.3 6.4-6.6 6.4-11.7 0-3.9-3.1-6.9-7-6.9Z"
          fill="#ea4335"
        />
        <circle cx="12" cy="9.4" r="2.6" fill="#fff" />
      </svg>
      {!compacto && <span>Ver en Maps</span>}
    </a>
  );
}
