'use client';
import { usarCatalogo } from './proveedor';
import { EstadoCatalogo } from './status';
import { formatearSoles } from '@/modules/reservas/dominio';
export function Canchas() {
  const { data } = usarCatalogo();
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">RECURSOS DEL LOCAL</div>
          <h1>
            Canchas<span>.</span>
          </h1>
          <p>Solo se muestran registros leídos de Supabase.</p>
        </div>
      </div>
      <EstadoCatalogo />
      {data && (
        <>
          <div className="court-cards">
            {data.recursos.map((c) => (
              <article className="panel" key={c.id}>
                <span className="badge neutral">Cancha</span>
                <h2>{c.nombre}</h2>
                {c.formato && <p>{c.formato}</p>}
                {c.descripcion && <p>{c.descripcion}</p>}
                <div className="court-prices">
                  <div>
                    <small>Precio por hora</small>
                    <strong>
                      {c.precio_hora_centimos === null ? 'Por definir' : formatearSoles(c.precio_hora_centimos)}
                    </strong>
                  </div>
                  <div>
                    <small>
                      {c.adelanto_fijo_centimos !== null
                        ? 'Adelanto por reserva'
                        : 'Adelanto por hora'}
                    </small>
                    <strong>
                      {(c.adelanto_fijo_centimos ?? c.adelanto_hora_centimos) === null
                        ? 'Por definir'
                        : formatearSoles((c.adelanto_fijo_centimos ?? c.adelanto_hora_centimos)!)}
                    </strong>
                  </div>
                </div>
                {c.incremento_reserva_minutos && (
                  <p>Duración en múltiplos de {c.incremento_reserva_minutos} minutos.</p>
                )}
                <p>Consultar el catálogo no confirma disponibilidad para reservar.</p>
              </article>
            ))}
          </div>
          {!data.recursos.length && (
            <section className="panel">
              <h2>No hay canchas publicadas</h2>
              <p>
                Completa y activa la cancha desde Supabase. Los borradores no aparecen en esta vista
                pública.
              </p>
            </section>
          )}
        </>
      )}
    </>
  );
}
